import { PhotonImage } from "@silvia-odwyer/photon-node";
import { randomBytes } from "node:crypto";
import { connect } from "./packages/coding-agent/src/luath-login.ts";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const home = mkdtempSync(join(tmpdir(), "luath-code-"));
const run = (key, ...args) =>
  new Promise((resolve) => {
    const p = spawn(
      process.execPath,
      [process.env.LUATH_TEST_CLI || new URL("luath.mjs", import.meta.url).pathname, ...args],
      {
        stdio: ["ignore", "pipe", "pipe"],
        cwd: home,
        env: {
          HOME: home,
          PATH: process.env.PATH,
          LUATH_KEY: key,
          LUATH_OFFLINE: "1", PI_SKIP_VERSION_CHECK: "1",
        },
        timeout: 60000,
      },
    );
    let text = "";
    for (const s of [p.stdout, p.stderr]) s.on("data", (b) => (text += b));
    p.on("close", (code) => resolve({ code, text }));
  });
let count = 0;
const server = createServer(async (req, res) => {
  let raw = "";
  for await (const b of req) raw += b;
  const q = JSON.parse(raw);
  assert.equal(req.url, "/v1/chat/completions");
  assert.equal(req.headers.authorization, "Bearer lr_pi_" + "b".repeat(64));
  assert.equal(q.model, "deepseek-v4.1-flash");
  assert.ok(q.stream && q.tools.some((t) => t.function.name === "read"));
  const step = ++count;
  if (step === 2) {
    const image = q.messages.flatMap(m => Array.isArray(m.content) ? m.content : [])
      .find(p => p.type === "image_url");
    assert.ok(image, "read image must be sent to the model");
    const data = image.image_url.url.split(",")[1];
    assert.ok(data.length > 0 && data.length < 1024 * 1024);
    const decoded = PhotonImage.new_from_byteslice(Buffer.from(data, "base64"));
    assert.equal(decoded.get_width(), 768);
    decoded.free();
  }
  if (step === 3)
    assert.ok(
      q.messages.some(
        (m) =>
          m.role === "tool" &&
          m.tool_call_id === "abc" &&
          JSON.stringify(m.content).includes("sample-42"),
      ),
    );
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const emit = (choices, usage) =>
    res.write(
      "data: " +
        JSON.stringify({
          id: "chatcmpl-fixture",
          object: "chat.completion.chunk",
          model: q.model,
          created: 1,
          choices,
          usage,
        }) +
        "\n\n",
    );
  emit([{ index: 0, delta: { role: "assistant" }, finish_reason: null }]);
  emit([
    {
      index: 0,
      delta:
        step < 3
          ? {
              tool_calls: [
                {
                  index: 0,
                  id: step === 1 ? "img" : "abc",
                  type: "function",
                  function: {
                    name: "read",
                    arguments: JSON.stringify({ path: step === 1 ? "sample.png" : "sample.txt" }),
                  },
                },
              ],
            }
          : { content: "LUATH_OK" },
      finish_reason: null,
    },
  ]);
  emit([{ index: 0, delta: {}, finish_reason: step < 3 ? "tool_calls" : "stop" }]);
  emit([], { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 });
  res.end("data: [DONE]\n\n");
});
try {
  assert.match((await run("")).text, /sign-in/);
  const list = await run("fixture", "--list-models", "luath");
  assert.match(list.text, /deepseek-v4.1-flash/);
  const path = join(home, ".luath/agent/models.json");
  const config = JSON.parse(readFileSync(path));
  assert.equal(
    config.providers.luath.baseUrl,
    "https://router-api.luath.web.id/v1",
  );
  const model = config.providers.luath.models[0];
  assert.equal(model.contextWindow, 1000000);
  assert.deepEqual(model.input, ["text", "image"]);
  assert.equal(model.maxTokens, 128000);
  for (const size of [65536, 1000000]) {
    model.contextWindow = size;
    delete model.luathManagedWindow;
    model.input = ["text"];
    model.maxTokens = 32768;
    writeFileSync(path, JSON.stringify(config));
    assert.equal((await run("fixture", "--list-models", "luath")).code, 0);
    const migrated = JSON.parse(readFileSync(path)).providers.luath.models[0];
    assert.equal(migrated.contextWindow, 1000000);
    assert.deepEqual(migrated.input, ["text", "image"]);
    assert.equal(migrated.maxTokens, 128000);
  }
  model.contextWindow = 1000000;
  model.input = ["text", "image"];
  model.maxTokens = 128000;
  assert.ok(!JSON.stringify(config).includes("fixture"));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  config.providers.luath.baseUrl =
    "http://127.0.0.1:" + server.address().port + "/v1";
  writeFileSync(path, JSON.stringify(config));
  writeFileSync(join(home, "sample.txt"), "sample-42");
  const pixels = randomBytes(768 * 768 * 4);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  const sample = new PhotonImage(pixels, 768, 768);
  const png = sample.get_bytes();
  sample.free();
  assert.ok(png.length > 1024 * 1024);
  writeFileSync(join(home, "sample.png"), png);
  const previous = globalThis.fetch;
  const key = "lr_pi_" + "b".repeat(64);
  let revoked = false;
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/start"))
      return Response.json({ code: "ABCD2345", device: "a".repeat(64) });
    if (url.endsWith("/token")) return Response.json(key);
    assert.equal(options.headers.Authorization, "Bearer " + key);
    revoked = true;
    return Response.json(true);
  };
  const dir = join(home, ".luath/agent");
  await connect(
    dir,
    "login",
    () => {},
    async () => {},
  );
  const res = await run(
    "",
    "--no-session",
    "--tools",
    "read",
    "-p",
    "Read sample.txt",
  );
  assert.equal(res.code, 0, res.text);
  assert.match(res.text, /LUATH_OK/);
  assert.equal(count, 3);
  await connect(dir, "logout");
  assert.ok(revoked);
  assert.equal(
    JSON.parse(readFileSync(join(dir, "auth.json"))).luath,
    undefined,
  );
  globalThis.fetch = previous;
  console.log(
    "PASS onboarding, provider selection, read tool, second round, final SSE",
  );
} finally {
  server.close();
  rmSync(home, { recursive: true, force: true });
}
