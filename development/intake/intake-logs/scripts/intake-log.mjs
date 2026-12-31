#!/usr/bin/env node
import { runParser } from '../../scripts/lib/parse.mjs';

runParser('logs', process.argv.slice(2));
