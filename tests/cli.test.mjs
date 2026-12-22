import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../bin/cli.mjs');

function runCli(args, input) {
  return spawnSync(process.execPath, [CLI, ...args], {encoding: 'utf8', input});
}

test('CLI reconciles built-in sample in JSON mode', () => {
  const res = runCli(['--sample', '--json']);
  assert.equal(res.status, 0);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.rowCount, 4);
  assert.equal(parsed.closingFormatted, '1372.32');
  assert.equal(parsed.gaps.length, 0);
});

test('CLI detects balance gap from stdin and exits 1', () => {
  const csv = [
    'Date,Description,Debit,Credit,Balance',
    '2026-10-05,Opening,,100.00,100.00',
    '2026-10-06,Coffee,10.00,,85.00',
  ].join('\n');
  const res = runCli(['-', '--json'], csv);
  assert.equal(res.status, 1);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.gaps.length, 1);
});
