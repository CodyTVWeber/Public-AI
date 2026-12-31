#!/usr/bin/env node
import { runParser } from '../../scripts/lib/parse.mjs';

runParser('ci', process.argv.slice(2));
