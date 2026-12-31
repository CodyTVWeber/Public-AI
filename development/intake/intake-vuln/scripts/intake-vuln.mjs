#!/usr/bin/env node
import { runParser } from '../../scripts/lib/parse.mjs';

runParser('vuln', process.argv.slice(2));
