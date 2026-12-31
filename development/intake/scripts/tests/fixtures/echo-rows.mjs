#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const flag = process.argv.indexOf('--rows');
if (flag < 0 || !process.argv[flag + 1]) process.exit(2);
process.stdout.write(readFileSync(process.argv[flag + 1], 'utf8'));
