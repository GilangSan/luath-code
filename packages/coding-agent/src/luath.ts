import { mkdirSync, writeFileSync } from "node:fs";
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
	init("models.json", {
		providers: {
			luath: {
				baseUrl: "https://router-api.luath.web.id/v1",
				api: "openai-completions",
				apiKey: "$LUATH_KEY",
				models: [
					{
						id,
						name: "DeepSeek V4.1 Flash",
						input: ["text"],
						reasoning: false,
						contextWindow: 65536,
						maxTokens: 32768,
						compat: {
							supportsStore: false,
							supportsUsageInStreaming: true,
							maxTokensField: "max_tokens",
						},
					},
				],
			},
		},
	});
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
