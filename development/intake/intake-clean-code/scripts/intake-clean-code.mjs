#!/usr/bin/env node
import { runParser } from '../../scripts/lib/parse.mjs';

runParser('clean-code', process.argv.slice(2));
