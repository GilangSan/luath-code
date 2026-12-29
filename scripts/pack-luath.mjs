// Run after building the workspace. Keep the upstream workspace identities intact.
import { cpSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
const dest = process.argv[2];
mkdirSync(dest);
const source = "packages/coding-agent";
const { dependencies, piConfig } = JSON.parse(readFileSync(source + "/package.json", "utf8"));
for (const path of ["LICENSE", "README.md", "PI-UPSTREAM.md", "docs/guide.md", "docs/development.md"])
  cpSync(path, join(dest, path));
for (const path of ["dist/bundle", "dist/modes/interactive/theme", "dist/modes/interactive/assets", "dist/core/export-html", "schemas"])
  cpSync(join(source, path), join(dest, path), { recursive: true, filter: file => !file.endsWith(".map") });
const bin = "dist/bundle/cli.js";
writeFileSync(join(dest, "package.json"), JSON.stringify({
  name: "luath-code", version: "0.1.0", type: "module", piConfig,
  description: "Terminal coding agent with Luath Router and browser login",
  license: "MIT", repository: {type:"git",url:"git+https://github.com/GilangSan/luath-code.git"},
  engines: {node: ">=22.19.0"}, bin: {luath: bin, "luath-code": bin},
  dependencies: {jiti: dependencies.jiti, "@silvia-odwyer/photon-node": dependencies["@silvia-odwyer/photon-node"]}
}, null, 2)+"\n");
// Luath initializes its provider asynchronously before starting the CLI.
writeFileSync(join(dest, bin), `#!/usr/bin/env node
import { enableCompileCache } from "node:module";
enableCompileCache();
for (const option of ["OFFLINE", "PACKAGE_DIR", "SHARE_VIEWER_URL"]) {
  const value = process.env["LUATH_" + option];
  if (value) process.env["PI_" + option] = value;
}
await import("./cli-runtime.js");
`);
