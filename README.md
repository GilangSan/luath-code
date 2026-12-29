# Luath Code

Run Luath Code in your terminal with [Luath Router](https://router.luath.web.id) as the default provider. Sign in through your browser, open a project, and ask Luath Code to explain a file or work on a change.

The [CLI entry point](packages/coding-agent/src/cli.ts) initializes [Luath Router](packages/coding-agent/src/luath.ts) and [browser authentication](packages/coding-agent/src/luath-login.ts) directly. The agent loop, tools and terminal UI come from the source in this repository.

## Quick start

Use Node.js 22.19.0 or later and npm.

```sh
npm install -g luath-code
luath login
luath
```

Without a global install, use `npx luath-code@latest login` and then `npx luath-code@latest`. Both `luath` and `luath-code` launch the same CLI. To update, run `npm install -g luath-code@latest`. To uninstall, run `luath logout` followed by `npm uninstall -g luath-code`.

Use only the code printed by **your own** `luath login` command.

1. If your browser does not open, visit [Connect Luath Code](https://router.luath.web.id/sign-in?pi=1).
2. Sign in with Google and check the account shown on the page.
3. Enter the terminal code within five minutes and select **Approve access**.
4. Wait for **Connected to Luath Router** in the terminal.

New eligible accounts receive 1 million Router Tokens (RT) at signup. Model requests spend RT, including follow-up requests after a tool runs. Check your [usage](https://router.luath.web.id/usage) and [balance](https://router.luath.web.id/billing) before long sessions.

### Try a file review

From a trusted project containing a README, run this command. It sends the prompt and any file content read by the agent to the model.

```sh
luath --no-session --tools read -p "Read README.md and summarize the setup instructions."
```

Run `luath` for an interactive session. By default Luath Code can read and write files and execute shell commands. Review changes with `git diff` before committing. Tool selection alone does not isolate a project from the rest of your machine.

## Commands

| Command | What it does |
| --- | --- |
| `luath login` | Connect a Router account through a browser. |
| `luath` | Start Luath Code in the current directory. First interactive use can start login automatically. |
| `luath --tools read` | Start a session with only the built-in read tool selected. |
| `luath -p "Explain this project"` | Print a response and exit. |
| `luath --continue` | Continue the most recent session in this directory. |
| `luath --resume` | Choose a saved session. |
| `luath --list-models luath` | List matching models after authentication. |
| `luath logout` | Revoke the browser-issued Luath Code key and remove it from the profile. |
| `luath --help` | Show the Luath Code options. |
| `luath --version` | Print the Luath Code version. |

The CLI handles login and logout as the first argument. Other arguments pass through to Luath Code. For more examples, see the [upstream CLI reference](https://github.com/badlogic/pi-mono/blob/d5c6ac060b2949b62a0ff274da7e27fb10ed0cbb/packages/coding-agent/docs/cli.md).

## Optional installation from source

These shell examples target Linux and macOS. You need Git, Node.js 22.19.0 or later, and npm. Check your version with `node --version`.

```sh
git clone https://github.com/GilangSan/luath-code.git
cd luath-code
npm ci --ignore-scripts
npm run hydrate:model-data
node test-luath.mjs
mkdir -p "$HOME/.local/bin"
ln -s "$PWD/luath.mjs" "$HOME/.local/bin/luath"
export PATH="$HOME/.local/bin:$PATH"
luath login
```

Keep the clone in place and include `~/.local/bin` in your shell PATH. If a command named luath already exists, check its destination before replacing it. You can also skip the symlink and use `node luath.mjs login` or `node /absolute/path/to/luath-code/luath.mjs` from any project.

To update, run the following commands in the clone.

```sh
git pull --ff-only
npm ci --ignore-scripts
npm run hydrate:model-data
node test-luath.mjs
```

To uninstall, run `luath logout` first, then remove only the symlink you created at `~/.local/bin/luath`. Your local sessions and settings remain under `~/.luath/agent`. Review them before removing that directory. Your ordinary Luath Code profile is separate.

## Guides

- [Authentication, configuration, usage limits, and troubleshooting](docs/guide.md)
- [Development, architecture, and offline tests](docs/development.md)
- [Router API documentation](https://router.luath.web.id/docs)
- [Terms](https://router.luath.web.id/terms) and [privacy](https://router.luath.web.id/privacy)

## Attribution

Luath Code retains Pi's [MIT license](LICENSE) and upstream history. See the [original README](PI-UPSTREAM.md) for the rest of the monorepo.
