#!/usr/bin/env node
import { join } from "node:path";
import { writeJson } from "../lib/common.mjs";
import { parseCli, requireOptions } from "../lib/cli.mjs";
import { addressesOf, parseDocSpecs } from "../lib/web/docs.mjs";
import { loadDocs } from "../lib/web/styled.mjs";

const HELP = `usage: addresses.mjs --docs NAME=PATH[,NAME=PATH...] --out DIR
Writes DIR/addresses.json listing every heading address ('## <address> ...', '### <address> ...') per doc; .html docs list every element carrying data-address="<address>".
exit: 0 ok, 2 usage, 3 input error`;

const { values } = parseCli(process.argv.slice(2), { help: HELP, options: { docs: { type: "string" }, out: { type: "string" } } });
requireOptions(values, ["docs", "out"]);
const doc = addressesOf(loadDocs(parseDocSpecs(values.docs)));
writeJson(join(values.out, "addresses.json"), doc);
console.log(Object.entries(doc.docs).map(([name, v]) => `${name}=${v.addresses.length}`).join(" "));
