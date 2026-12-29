import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const url = "https://router.luath.web.id/sign-in?pi=1";
function openBrowser() {
	const [exe, ...args] =
		process.platform === "darwin"
			? ["open", url]
			: process.platform === "win32"
				? ["rundll32.exe", "url.dll,FileProtocolHandler", url]
				: ["xdg-open", url];
	const child = spawn(exe, args, { detached: true, stdio: "ignore" });
	child.on("error", () => {});
	child.unref();
}
async function request<T = unknown>(action: string, code?: string, key?: string): Promise<T> {
	const res = await fetch(`https://router-api.luath.web.id/v1/device/${action}`, {
		method: "POST",
		redirect: "error",
		signal: AbortSignal.timeout(12000),
		headers: {
			"Content-Type": "application/json",
			...(key ? { Authorization: `Bearer ${key}` } : {}),
		},
		body: JSON.stringify({ code }),
	});
	if (action === "revoke" && res.status === 401) return true as T;
	if (action === "token" && (res.status === 202 || res.status === 429)) return false as T;
	if (res.status === 409)
		throw Error("API key limit reached. Revoke an unused key at https://router.luath.web.id/api-keys");
	if (!res.ok) throw Error(`Login request failed (${res.status}). Retry with luath login.`);
	return (await res.json()) as T;
}
export async function connect(dir: string, action: string | null, open = openBrowser, pause = wait) {
	const path = join(dir, "auth.json");
	function read() {
		try {
			return JSON.parse(readFileSync(path, "utf8"));
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
			throw Error("Cannot read Luath auth.json");
		}
	}
	function save(auth: Record<string, unknown>) {
		const tmp = `${path}.${randomUUID()}`;
		writeFileSync(tmp, `${JSON.stringify(auth, null, 2)}\n`, {
			mode: 0o600,
			flag: "wx",
		});
		renameSync(tmp, path);
	}
	const existing = read().luath?.key;
	if (action === "logout") {
		if (!existing?.startsWith("lr_pi_")) {
			console.error("No browser login saved.");
			return;
		}
		await request("revoke", undefined, existing);
		const auth = read();
		if (auth.luath?.key === existing) {
			delete auth.luath;
			save(auth);
		}
		console.error("Luath Code access revoked.");
		return;
	}
	if (existing) {
		if (action === "login") console.error("Already signed in. Use luath logout to change accounts.");
		return;
	}
	if (!action && process.env.LUATH_KEY?.trim()) return;
	if (!action && !process.stdin.isTTY) throw Error(`Run luath login to sign in at ${url}`);
	const { code, device } = await request<{ code: string; device: string }>("start");
	if (!/^[A-Z2-7]{8}$/.test(code) || !/^[a-f0-9]{64}$/.test(device)) throw Error("Invalid device response");
	console.error(
		"Open " +
			url +
			"\nEnter this code within 5 minutes: " +
			code.slice(0, 4) +
			"-" +
			code.slice(4) +
			"\nDo not share this code.",
	);
	open();
	const deadline = Date.now() + 300000;
	while (Date.now() < deadline) {
		await pause(3000);
		const key = await request<string | false>("token", device);
		if (!key) continue;
		if (!/^lr_pi_[a-f0-9]{64}$/.test(key)) throw Error("Invalid credential");
		try {
			const auth = read();
			if (auth.luath) throw Error("Account changed");
			auth.luath = { type: "api_key", key };
			save(auth);
		} catch {
			await request("revoke", undefined, key);
			throw Error("Could not save login. New access revoked.");
		}
		console.error("Connected to Luath Router.");
		return;
	}
	throw Error("Code expired. Run luath login again.");
}
