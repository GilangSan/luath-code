import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { connect } from "./luath-login.ts";

export async function configureLuath(args: string[]) {
	const dir = join(homedir(), ".luath", "agent");
	process.env.LUATH_CODING_AGENT_DIR = dir;
	mkdirSync(dir, { recursive: true, mode: 0o700 });
	function init(file: string, config: unknown) {
		try {
			writeFileSync(join(dir, file), `${JSON.stringify(config, null, 2)}\n`, {
				flag: "wx",
				mode: 0o600,
			});
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
		}
	}
	const id = "deepseek-v4.1-flash";
	const defaults = {
		providers: {
			luath: {
				baseUrl: "https://router-api.luath.web.id/v1",
				api: "openai-completions",
				apiKey: "$LUATH_KEY",
				models: [
					{
						id,
						name: "DeepSeek V4.1 Flash",
						input: ["text", "image"],
						reasoning: false,
						contextWindow: 1_000_000,
						maxTokens: 128_000,
						compat: {
							supportsStore: false,
							supportsUsageInStreaming: true,
							maxTokensField: "max_tokens",
						},
					},
				],
			},
		},
	};
	const path = join(dir, "models.json");
	init("models.json", defaults);
	const original = readFileSync(path, "utf8");
	const config = JSON.parse(original);
	const provider = config?.providers?.luath;
	const entry = Array.isArray(provider?.models) ? provider.models.find((m: { id?: string }) => m?.id === id) : null;
	if (
		provider?.baseUrl === defaults.providers.luath.baseUrl &&
		entry &&
		(entry.contextWindow === 65536 ||
			entry.contextWindow === 1_000_000 ||
			(Number.isSafeInteger(entry.contextWindow) && entry.contextWindow === entry.luathManagedWindow))
	) {
		let limit = entry.contextWindow === 65536 ? 1_000_000 : entry.contextWindow;
		if (
			!process.env.LUATH_OFFLINE &&
			!process.env.PI_OFFLINE &&
			!args.some((a) => ["--version", "-v", "--help", "-h", "logout"].includes(a))
		) {
			try {
				const response = await fetch("https://router-api.luath.web.id/api/prices", {
					redirect: "error",
					signal: AbortSignal.timeout(1500),
				});
				if (response.ok) {
					const data = (await response.json()) as { model: string; contextWindow: number };
					if (
						data.model === id &&
						Number.isSafeInteger(data.contextWindow) &&
						data.contextWindow > 32768 &&
						data.contextWindow <= 1_000_000
					)
						limit = data.contextWindow;
				}
			} catch {
				/* Keep the last known window when offline. */
			}
		}
		const oldTextOnly = Array.isArray(entry.input) && entry.input.length === 1 && entry.input[0] === "text";
		const oldMaxTokens = entry.maxTokens === 32768;
		if ((limit !== entry.contextWindow || oldTextOnly || oldMaxTokens) && readFileSync(path, "utf8") === original) {
			if (limit !== entry.contextWindow) {
				entry.contextWindow = limit;
				entry.luathManagedWindow = limit;
			}
			if (oldTextOnly) entry.input = ["text", "image"];
			if (oldMaxTokens) entry.maxTokens = 128_000;
			const tmp = path + "." + process.pid + ".tmp";
			writeFileSync(tmp, JSON.stringify(config, null, 2), { flag: "wx", mode: 0o600 });
			renameSync(tmp, path);
		}
	}
	init("settings.json", {
		defaultProvider: "luath",
		defaultModel: id,
		retry: { enabled: false, provider: { maxRetries: 0 } },
	});
	const action = ["login", "logout"].includes(args[0]) ? args[0] : null;
	if (!["--help", "-h", "--version", "-v"].includes(args[0])) {
		try {
			await connect(dir, action);
		} catch (e) {
			console.error(e instanceof Error ? e.message : "Login failed");
			process.exit(1);
		}
		if (action) process.exit(0);
	}
}
