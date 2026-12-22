# Ledger Paste (CSV/TSV → Reconciled QBO/IIF/CSV)

[![CI](https://github.com/any1tan/ledger-paste-qbo/actions/workflows/ci.yml/badge.svg)](https://github.com/any1tan/ledger-paste-qbo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Offline **Chrome/Edge MV3 extension** and **zero-dependency CLI** to paste bank statement CSV/TSV rows, reconcile running balances in integer cents, catch duplicates or gaps, and export clean CSV, QuickBooks IIF, or QBO files — without uploading financial records.

![Ledger Paste workspace](docs/01-workspace.png)

![Ledger Paste balance review](docs/02-review.png)

## Install

### Chrome / Edge Extension (Unpacked)

1. Download `ledger-paste-qbo-v1.0.1.zip` from [GitHub Releases](https://github.com/any1tan/ledger-paste-qbo/releases/latest) and extract it.
2. Open `chrome://extensions` (or `edge://extensions`), enable **Developer mode**, and click **Load unpacked**.
3. Select the extracted folder and open the Side Panel or popup.

### Zero-Dependency CLI (Node 18+)

```bash
node bin/cli.mjs --sample
node bin/cli.mjs --json statement.csv
node bin/cli.mjs --opening 1250.00 statement.csv
cat statement.tsv | node bin/cli.mjs -
```

Exit codes: `0` when all checked balances tie out, `1` when balance gaps or parse errors occur, `2` on invalid usage.

## Privacy Guarantee

All reconciliation and formatting execute locally in memory. Read the full policy: [bankstatementextractor.com/privacy/ledger-paste-qbo-mv3](https://bankstatementextractor.com/privacy/ledger-paste-qbo-mv3).

## Free Open-Source vs Pro (`LedgerLocal` — `$39.99` & PDF OCR Web)

| Feature | Open-Source Extension & CLI (`MIT`) | Pro: LedgerLocal for Mac (`$39.99`) & Web |
| --- | --- | --- |
| Paste CSV / TSV rows & verify running balances | Free, offline | Included |
| Duplicate & missing-row gap detection | Free | Included |
| Native `OFX` / `MT940` / `BAI2` bank statement parsing | Not included | **Included in LedgerLocal** |
| Scanned or multi-page PDF bank statement OCR → QBO/Excel | Not included | **Included on Web** ([bankstatementextractor.com](https://bankstatementextractor.com/)) |
| Native macOS app (no browser copy-paste) | — | [LedgerLocal Overview](https://bankstatementextractor.com/mac) · [Mac App Store](https://apps.apple.com/us/app/ledgerlocal-bank-statements/id6841832311?mt=12) · [Direct DMG](https://bankstatementextractor.com/mac/downloads/LedgerLocal.dmg) |
| Web PDF extraction & pricing | — | [bankstatementextractor.com](https://bankstatementextractor.com/) · [Pricing](https://bankstatementextractor.com/pricing) |

> Need BAI2 / MT940 / ACH / X12 835 controls directly inside Google Sheets or Excel? See [folio-reconcile-preview](https://github.com/any1tan/folio-reconcile-preview).

## Run Tests Locally

```bash
npm test
```

Includes 29 unit tests covering CSV/TSV/semicolon/pipe parsing, integer-cent math, international IIF text safety, QBO formatting, plus CLI integration tests.

## License

[MIT](LICENSE)
