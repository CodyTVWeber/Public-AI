#!/usr/bin/env node
import { runParser } from '../../scripts/lib/parse.mjs';

runParser('bug-form', process.argv.slice(2));
