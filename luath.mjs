#!/usr/bin/env node
import "./packages/coding-agent/src/experimental/source-resolver.ts";
for (const option of ["OFFLINE", "PACKAGE_DIR", "SHARE_VIEWER_URL"]) {
 const value = process.env[`LUATH_${option}`];
 if (value) process.env[`PI_${option}`] = value;
}
await import("./packages/coding-agent/src/cli.ts");
