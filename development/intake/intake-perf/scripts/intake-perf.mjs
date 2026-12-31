#!/usr/bin/env node
import { runParser } from '../../scripts/lib/parse.mjs';

runParser('perf', process.argv.slice(2));
