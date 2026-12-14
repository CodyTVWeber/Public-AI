#!/usr/bin/env node
import { printFail } from "../lib/errors.mjs";
import { runUser } from "../lib/user-home.mjs";

try {
  process.exit(runUser(process.argv.slice(2)));
} catch (err) {
  process.exit(printFail(err, "public-ai-user"));
}
