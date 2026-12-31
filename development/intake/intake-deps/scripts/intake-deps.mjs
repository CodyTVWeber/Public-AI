#!/usr/bin/env node
import { runParser } from '../../scripts/lib/parse.mjs';

runParser('deps', process.argv.slice(2));
