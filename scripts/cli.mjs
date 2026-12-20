#!/usr/bin/env node
/**
 * Human Craft CLI — npx human-craft <check|verify> ...
 *
 *   human-craft check <file>            scan prose or HTML/CSS for AI tells
 *   human-craft verify <orig> <repaired> verify Do-NOT tokens + change rate
 *
 * Forwarding wrapper: runs scripts/scan-tells.mjs / slop-scan.mjs / verify-donot.mjs with the
 * same Node binary and streams their output.
 */
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'package.json'), 'utf8'));

function usage() {
  console.log(`human-craft v${PKG.version}

Usage:
  human-craft check <file> [--lang auto|en|ko|ja] [--profile brand-profile.yml] [--json]
      Scan a prose file (writing tells) or an .html/.htm/.jsx/.tsx/.vue file (design tells).
  human-craft verify <original> <repaired> [--profile brand-profile.yml] [--preset <name>]
                     [--extra-terms "a,b"] [--strict] [--fail-on-added] [--json]
      Check that protected tokens survived and the change-rate ceiling was respected.
  human-craft --version | --help

Exit codes: 0 pass · 1 fail (verify) · 2 CLI error`);
}

const args = process.argv.slice(2);
const cmd = args[0];

if (!cmd || cmd === '--help' || cmd === '-h') {
  usage();
  process.exit(0);
}
if (cmd === '--version' || cmd === '-v') {
  console.log(PKG.version);
  process.exit(0);
}

function run(script, argv) {
  const res = spawnSync(process.execPath, [path.join(HERE, script), ...argv], { stdio: 'inherit' });
  process.exit(res.status ?? 2);
}

if (cmd === 'check' || cmd === 'scan') {
  const rest = args.slice(1);
  const file = rest.find((a) => !a.startsWith('-'));
  if (!file) {
    console.error('human-craft check: missing <file>');
    process.exit(2);
  }
  const isDesign = /\.(html?|jsx|tsx|vue)$/i.test(file);
  const forwarded = rest.filter((a, i) => a !== file || false);
  if (isDesign) {
    const out = ['--input', file];
    if (rest.includes('--json')) out.push('--json');
    run('slop-scan.mjs', out);
  } else {
    run('scan-tells.mjs', ['--input', file, ...forwarded.filter((a) => a !== file && a !== 'check')]);
  }
} else if (cmd === 'verify') {
  const rest = args.slice(1);
  const positional = rest.filter((a) => !a.startsWith('-'));
  const flags = rest.filter((a) => a.startsWith('-'));
  if (positional.length < 2) {
    console.error('human-craft verify: usage: human-craft verify <original> <repaired> [options]');
    process.exit(2);
  }
  const [orig, repaired, ...others] = positional;
  run('verify-donot.mjs', ['--orig', orig, '--repaired', repaired, ...others, ...flags]);
} else {
  console.error(`human-craft: unknown command "${cmd}"`);
  usage();
  process.exit(2);
}
