# Dataset export (v2)

A campaign's judgments ship as a **versioned export**: one JSONL file and one CSV
file with the same rows. A version is generated once and stored as it was
generated, so the file you download today is byte-for-byte the file you download
next month, and its hashes always describe it.

Exports are created and downloaded from the admin campaign page (**Export →
Versioned exports**). The partner results page (#256) lists them too.

## Versions

| Field | Meaning |
|---|---|
| `version` | 1, 2, 3 … per campaign. Each **New version** builds the export from the campaign's judgments at that moment. |
| `schema` | `centient.export.v2` |
| `rowCount` | Judgments in the file. Gold checks are never exported. |
| `paidRowCount` | Rows that carry a payout tx hash. |
| `jsonlSha256`, `csvSha256` | SHA-256 of the exact file bytes, lowercase hex. The download also sends it as `X-Export-Sha256`. |

Two versions built from the same judgments are byte-identical. A version built
after another payout lands differs only in that row's payout fields.

Check a download against its recorded hash:

```bash
shasum -a 256 campaign_v1.jsonl
```

## Rows

Rows are ordered by `created_at` (oldest first), with ties broken by `judgment_id`. Every row has these fields, in this order. The order is the same in JSONL keys and CSV columns.

| Field | Type | Meaning |
|---|---|---|
| `judgment_id` | string | The judgment (submission) id. |
| `campaign_id` | string | The Centient campaign id. |
| `task_id` | string | The task the judgment answers. |
| `split` | `train` \| `validation` \| `test` | See [Splits](#splits). |
| `prompt` | string | The task prompt. |
| `response_a`, `response_b` | string | The two responses shown. |
| `chosen_side` | `A` \| `B` | The side the contributor picked. |
| `chosen`, `rejected` | string | The picked response and the other one. |
| `reason` | string | The contributor's reason. |
| `category` | string \| null | The task category. |
| `model_a`, `model_b` | string \| null | The models behind each response, when known. |
| `contributor` | string | The contributor's Stellar wallet (`G…`), or `user:` followed by 16 hex characters (the start of SHA-256 of their user id) when no wallet is linked. |
| `contributor_tier` | string \| null | The contributor's tier when they answered. |
| `payout_tx_hash` | string \| null | The payout transaction for this judgment, when the network accepted it (payout status `sent` or `confirmed`). |
| `payout_tx_url` | string \| null | That transaction on stellar.expert. |
| `created_at` | string | When the judgment was submitted, ISO 8601 UTC. |

### Encodings

- **JSONL**: UTF-8. One JSON object per line, keys in the order above, no spaces, and every line ends in `\n`, the last one included. Nulls are JSON `null`. A campaign with no judgments gives an empty file.
- **CSV**: UTF-8. A header row with the field names, then one line per row, lines ending in `\n`. A field containing `,`, `"`, CR or LF is wrapped in double quotes, with inner quotes doubled (RFC 4180). Null is an empty field. A field starting with `=`, `+`, `-`, `@`, tab or CR gets a leading `'` so spreadsheet apps open it as text, not a formula. Use the JSONL file for the exact text.

## Splits

Each judgment's split depends only on its id, so it never changes between versions:

1. Take SHA-256 of the UTF-8 string `centient-split-v1:<judgment_id>`.
2. Read its first 4 bytes as a big-endian unsigned integer and take it modulo 100.
3. 0–79 is `train`, 80–89 is `validation`, 90–99 is `test`.

```bash
printf 'centient-split-v1:judgment-13' | openssl dgst -sha256
# bd65de5f… → 0xbd65de5f % 100 = 87 → validation
```

## Payout provenance

Every judgment whose payout the network accepted carries `payout_tx_hash` and a
`payout_tx_url` that opens the payment on stellar.expert (testnet). A payout
whose outcome is still unknown (being reconciled) carries no hash until it
resolves. A later version then picks it up.
