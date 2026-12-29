# Development

[README](../README.md) · [User guide](guide.md)

## Source map

- `luath.mjs` registers the workspace source resolver and loads the fork directly.
- `packages/coding-agent/src/cli.ts` initializes Luath before the agent starts.
- `packages/coding-agent/src/luath.ts` initializes the isolated profile, model settings and login commands.
- `packages/coding-agent/src/luath-login.ts` opens the approval page, polls the Router device endpoint, and saves or revokes the resulting key.
- `test-luath.mjs` launches the fork from source in a temporary home directory and simulates both device authorization and model responses.

## Browser authorization

```mermaid
sequenceDiagram
    participant C as Luath CLI
    participant R as Luath Router
    participant B as Browser
    C->>R: POST /v1/device/start
    R-->>C: Short code and device secret
    C->>B: Open sign-in page without secrets
    B->>R: Sign in with Google and approve the short code
    loop Until approved or expired
        C->>R: POST /v1/device/token with device secret
        R-->>C: Pending or single-use exchange result
    end
    C->>C: Store key in the Luath profile
    C->>R: POST /v1/device/revoke on logout
```

Only the short code is shown to the user. The CLI polls every three seconds. It writes credentials through a temporary file and rename. If saving fails, it attempts to revoke the issued key. Keep the device secret and the full response body out of logs.

## Test locally

```sh
npm ci --ignore-scripts
npm run hydrate:model-data
node test-luath.mjs
```

Installation downloads dependencies unless already cached. The test needs a free loopback port and no paid credentials. It checks missing-login guidance, provider discovery, simulated approval, a streamed tool request, reading a temporary file, forwarding the tool result, the final response, and logout. The temporary profile is removed after the test.

This test does not exercise Google OAuth, production inference, or the operating system's browser opener. For a manual smoke test, use an authorized test account, check the account shown in the browser, and verify logout in the Router key list. A real model prompt spends RT.

## Upstream updates

The sync workflow checks the upstream main branch every six hours. It preserves Luath commits, stops on merge conflicts, and verifies the candidate in a separate read-only job. Review the comparison before merging into main. If GitHub blocks automated pull requests, open the comparison link from the workflow summary. Installed clones update with git pull and the dependency refresh in the README. Nothing is published to npm.

Use `npm run check -- --serial` on a CI runner to run all checks sequentially.

### npm distribution

Build the workspace with `npm run build` on a clean checkout. Run `node scripts/pack-luath.mjs /absolute/path/to/new-directory` to stage the CLI outside the repository. Run `npm pack` inside that directory. Install the resulting tarball in an empty test project and run `LUATH_TEST_CLI=/absolute/path/to/test/node_modules/.bin/luath node test-luath.mjs` from the checkout. Publish only the tested tarball after release approval. Never publish the upstream workspace packages.
