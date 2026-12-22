#!/usr/bin/env node
import fs from 'node:fs';
import {decimal, reconcile, sample} from '../extension/core.mjs';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

function printHelp() {
  process.stdout.write(
    `ledger-paste-qbo v${pkg.version}\n` +
    `Reconcile pasted CSV/TSV bank statement rows locally in integer cents.\n\n` +
    `Usage:\n` +
    `  ledger-paste-qbo <file.csv|-> [--opening <amount>] [--order auto|asc|desc] [--json]\n` +
    `  ledger-paste-qbo --sample [--json]\n\n` +
    `Options:\n` +
    `  --opening <amt>  Optional opening balance (e.g. 1250.00)\n` +
    `  --order <mode>   Row order: auto, asc, desc (default: auto)\n` +
    `  --sample         Reconcile built-in synthetic bank statement rows\n` +
    `  --json           Emit JSON output\n` +
    `  --version        Print version and exit\n` +
    `  -h, --help       Show this help message\n`
  );
}

function main(argv) {
  let asJson = false;
  let useSample = false;
  let opening = '';
  let order = 'auto';
  const files = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      printHelp();
      return 0;
    }
    if (arg === '--version') {
      process.stdout.write(`${pkg.version}\n`);
      return 0;
    }
    if (arg === '--json') asJson = true;
    else if (arg === '--sample') useSample = true;
    else if (arg === '--opening') opening = argv[++i] ?? '';
    else if (arg === '--order') order = argv[++i] ?? 'auto';
    else if (arg === '-' || !arg.startsWith('-')) files.push(arg);
    else {
      process.stderr.write(`Unknown option: ${arg}\n`);
      return 2;
    }
  }

  let text;
  if (useSample) {
    text = sample;
  } else if (files.length === 1) {
    text = files[0] === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(files[0], 'utf8');
  } else {
    printHelp();
    return 2;
  }

  let result;
  try {
    result = reconcile(text, order, opening);
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    return 1;
  }

  const hasIssues = (result.gaps?.length || 0) > 0;
  if (asJson) {
    process.stdout.write(JSON.stringify({
      version: pkg.version,
      rowCount: result.rows.length,
      closingCents: result.closing,
      closingFormatted: decimal(result.closing),
      checked: result.checked,
      duplicates: result.duplicates,
      gaps: result.gaps,
      rows: result.rows,
    }, null, 2) + '\n');
  } else {
    process.stdout.write(
      `Rows: ${result.rows.length} | Checked: ${result.checked} | Closing: ${decimal(result.closing)} | Duplicates: ${result.duplicates.length} | Gaps: ${result.gaps.length}\n`
    );
    for (const r of result.rows) {
      process.stdout.write(`  ${r.date}  ${decimal(r.amount).padStart(10)}  ${r.memo}\n`);
    }
    if (result.gaps.length) {
      process.stdout.write(`Balance gaps detected on ${result.gaps.length} row(s).\n`);
    }
  }
  return hasIssues ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
