#!/usr/bin/env node
import { setupCli } from "./cli/setup.ts";
import { configureLuath } from "./luath.ts";
import { main } from "./main.ts";

setupCli();
await configureLuath(process.argv.slice(2));
main(process.argv.slice(2));
