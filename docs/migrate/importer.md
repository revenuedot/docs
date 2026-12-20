---
title: How do I import a RevenueCat project with the revenuedot CLI?
description: "revenuedot import copies apps, SDK keys, catalog, customers, subscriptions and purchases from RevenueCat's API v2 into RevenueDot. It resumes after a stop and is safe to run again."
---

# How do I import a RevenueCat project with the revenuedot CLI?

Run `revenuedot import --from-revenuecat` in a terminal: it asks for a RevenueCat v2 secret key and a RevenueDot secret key, and hides what you type. It reads your RevenueCat project through RevenueCat's REST API v2 and writes it into RevenueDot: apps, public SDK keys, products, entitlements, offerings, packages, customers, aliases, attributes, subscriptions and one-time purchases. It sends no webhooks, resumes where it stopped, and a second run changes nothing that is already right.

**The CLI is on npm as [`revenuedot`](https://www.npmjs.com/package/revenuedot)** (Node.js 18.17 or newer), so `npx revenuedot` runs the latest release.

## Run it
```bash
npx revenuedot import --from-revenuecat --rc-project proj... --to https://revenuedot.example.com
```

It asks for the two secret keys it needs. Nothing you type or paste is shown, and the keys never go in a command, so they stay out of your shell history:
```text
RevenueCat secret API key (v2, sk_...):
RevenueDot secret API key for the target project:
```

From source instead (needs pnpm):
```bash
git clone https://github.com/revenuedot/revenuedot && cd revenuedot && pnpm install
pnpm --filter revenuedot cli import --from-revenuecat --rc-project proj... --to https://revenuedot.example.com
```

You need:
1. **A RevenueCat secret API key, version 2**, with read access to project configuration (apps, products, entitlements, offerings, packages) and customer information (customers, subscriptions, purchases). A RevenueCat OAuth token (`atk_...`) also works. A public SDK key does not.
2. **Your RevenueCat project id** (`proj...`). It is in the RevenueCat dashboard URL.
3. **A running RevenueDot server and a secret key** (`sk_...`) for the project you import into. Create one on the dashboard's **API keys** page. See [Which key goes where](../concepts/projects-and-apps.md#which-key-goes-where).

## Commands
| Command | What it does | Needs |
|---|---|---|
| `revenuedot import --from-revenuecat` | Imports the catalog, then customers page by page | `--rc-project`, `--to`; asks for both keys |
| `revenuedot import verify` | Compares every customer's active entitlements between RevenueCat and RevenueDot | `--rc-project`, `--to`; asks for both keys |
| `revenuedot import plan` | Prints the cutover steps with your app ids and URLs filled in | `--to` (`--rc-project` optional); asks for the RevenueDot key |
| `revenuedot import owners` | Finds the RevenueCat customer behind each App Store and Google Play subscription RevenueDot holds, then imports those customers | `--rc-project`, `--to`; asks for both keys |

## Flags
| Flag | Meaning | Default |
|---|---|---|
| `--rc-project <id>` | RevenueCat project id | `REVENUECAT_PROJECT_ID` |
| `--to <url>` | Your RevenueDot server, e.g. `http://localhost:8787` | `REVENUEDOT_URL` |
| `--to-project <id>` | RevenueDot project id | the key's project |
| `--state <file>` | State file for resuming | `./revenuedot-import-<rc project>.json` |
| `--dry-run` | Read everything and report what would change; write nothing | off |
| `--restart` | Ignore the state file and start from the first customer (catalog objects deleted in RevenueDot stay deleted) | off |
| `--concurrency <n>` | Customers fetched in parallel | 4 |
| `--limit <n>` | Import only the first n customers, for a trial run | all |
| `--page-size <n>` | Customers per page and per import call, at most 100 | 50 |
| `--google-tokens <csv>` | Google Play purchase tokens you already have | none |
| `--no-public-keys` | Keep RevenueDot's own SDK keys instead of copying RevenueCat's | off (keys are copied) |
| `--emit-events` | Record lifecycle events and send webhooks for imported purchases | off |
| `--since-days <n>` | `import owners`: only subscriptions with access in the last n days | 35 |
| `--all` | `import owners`: every subscription, however long ago it ended | off |
| `--json` | Print the report as JSON | off |
| `-h`, `--help` | Show help | |

One more flag exists for testing and is not in `--help`: `--rc-url <url>` (RevenueCat's API base, default `https://api.revenuecat.com`). `--from-revenuecat` names the source; it is accepted but not required.

**A page that times out.** The CLI waits 60 seconds for each import call and tries a page that timed out once more. If it times out again, the import stops with a message such as `Run the same command again with --page-size 25: it resumes at this page.` Run that command: the state file keeps every page already imported, and pages are idempotent. Versions before 0.3.0 read pages of 100 and retried a timed-out page five times.

**Keys.** In a terminal, the CLI asks for each missing key with hidden input. It accepts a RevenueCat secret key (`sk_...`) or OAuth token (`atk_...`) and asks again when you paste a public SDK key. Without a terminal (CI, piped input), nothing can be typed, so set the keys from your secret store:

| Variable | Key | Flag (also works) |
|---|---|---|
| `REVENUECAT_API_KEY` | RevenueCat secret key, v2 (`sk_...`) or OAuth token (`atk_...`) | `--rc-key <key>` |
| `REVENUEDOT_API_KEY` | RevenueDot secret key of the target project | `--to-key <key>` |

A key passed as `--rc-key` or `--to-key` stays in your shell history, so prefer the prompt or the variable. A flag wins over its variable, and either one skips the prompt. `REVENUECAT_PROJECT_ID` and `REVENUEDOT_URL` work the same way for `--rc-project` and `--to`.

**Exit codes:** `0` success; `1` failure, or differences found by `import verify`, or a customer list `import verify` had to cut short (the reason is under Warnings, `warnings` in `--json`; with no differences the report starts with "Incomplete"); `2` wrong usage, such as a missing flag, a missing key without a terminal, or a public key passed as `--rc-key`; `130` cancelled with Ctrl+C at a key prompt.

Source: [`packages/importer/src/cli.ts`](https://github.com/revenuedot/revenuedot/blob/main/packages/importer/src/cli.ts).

## Start with a dry run
```bash
npx revenuedot import --from-revenuecat --rc-project proj... --to http://localhost:8787 --dry-run
```
A dry run reads the whole RevenueCat project and prints what it would create. It writes nothing to RevenueDot and does not save a state file. Add `--limit 50` to try the real import on 50 customers first.

## Stop and resume at any time
- Progress shows on one line on stderr. The report goes to stdout.
- The state file (`revenuedot-import-<rc project>.json` by default) records the catalog mapping, the last customer page that finished, the counts and the problems found.
- If the run stops (network error, Ctrl-C, a closed laptop), run the same command again. It continues after the last finished page.
- When a pass has finished, running the command again starts a new full pass. Because the import is idempotent, this is how you keep RevenueDot current during the [dual run](dual-run.md); a daily run is safe.
- A state file belongs to one RevenueCat project and one RevenueDot project. Use `--state` with another file, or `--restart`, to import somewhere else.

**Speed:** about 5 requests per customer. RevenueCat allows 480 requests a minute ([rate limits](https://www.revenuecat.com/docs/api-v2)), so expect about 90 customers a minute (100,000 customers take about 18 hours). On a 429 the importer waits for `Retry-After`, and it retries 5xx answers.

## Re-runs keep the catalog you edit in RevenueDot
The first import makes RevenueDot's catalog match RevenueCat's: products, entitlements and their products, offerings with their metadata, packages and the current offering. From then on the catalog in RevenueDot is yours. Once a project holds an import, a re-run (CLI 0.3.10 and later, also with `--ids` and `--restart`):
- Adds what is new in RevenueCat: apps, products, entitlements, and new offerings with their packages. A new product joins its entitlements, so its buyers get access, and joins an existing package that has no product for its app yet. A package RevenueCat adds to an offering RevenueDot already has is not added; it shows up in the notes.
- Changes nothing RevenueDot already has: no renames, positions, metadata, product attachments, archiving or current offering. It sets a current offering only when RevenueDot has none, and it never touches targeting rules.
- Keeps objects you deleted in RevenueDot deleted, as long as you keep the same state file.
- Finishes what a run that stopped part-way left half done: the state file lists each object a run creates until its catalog step finishes (an `--ids` run never writes the state file, so it lists nothing).
- Lists each difference from RevenueCat it kept under Notes in the report, for example `RevenueDot's current offering is yearly_trial, RevenueCat's is regular; kept RevenueDot's.` Run with `--dry-run` to see them without writing anything.

"Holds an import" means the server recorded an import of customers into the project (`imported_at` in [`GET …/import/status`](#the-server-endpoints-it-calls)) or the state file has finished a catalog. RevenueDot servers from 2026-12-20 on return `imported_at`; older self-hosted servers leave it out, and projects whose only imports ran before 2026-10-04 return null. In those cases only the state file counts, so keep the same state file between runs (a CI job or a second machine without it runs as a first import and resets the catalog to RevenueCat's). Versions before 0.3.10 reset the catalog on every run.

## Read the report
```text
Import finished: RevenueCat project proj1ab2c3d4 -> https://revenuedot.example.com (project projujvzn2wl).

Catalog
  Apps           2 created, 0 already there
  Products       6 created, 0 already there
  Entitlements   1 created, 0 already there
  Offerings      2 created, 0 already there
  Packages       4 created, 0 already there
  SDK keys       2 kept (existing app builds keep working with RevenueDot)

Customers (pass 1, complete)
  1200 customers imported (1180 new, 20 merged with existing ones)
  950 subscriptions, 130 one-time purchases
  310 Google Play subscriptions need a purchase token (add the service account and run again; see "revenuedot import plan")

Store credentials to re-enter in RevenueDot (they cannot be exported)
  - ...
```
The problem sections are **Store credentials to re-enter**, **Skipped**, **Errors** and **Notes**. Each shows 50 lines; the full list is in the state file. `--json` prints everything.

After the first import, enter each app's store credentials in the dashboard (**Apps** → your app) and **run the import again**. With the credentials in place, RevenueDot:
- confirms each App Store subscription's `original_transaction_id` with Apple, and
- looks up each Google Play subscription's purchase token from its order id.

That is how RevenueDot recognises the imported subscription when the store or the app reports on it later, instead of creating a second one. See [Connect the App Store](../guides/app-store.md) and [Connect Google Play](../guides/google-play.md).

## Check the result with import verify
```bash
npx revenuedot import verify --rc-project proj... --to https://revenuedot.example.com
```
For every customer it compares the active entitlements (by identifier), their expiry dates, and how many subscriptions give access. It prints totals for customers, active subscriptions and active entitlements on both sides, then each difference, and exits with `1` when there is one, or when a customer list had to be cut short (the reason is under Warnings, `warnings` in `--json`; with no differences the report starts with "Incomplete"). Purchases made since the last import show up as differences: run the import again, then verify again. `--limit` and `--concurrency` work here too.

## Bring over the customer behind each store subscription
```bash
npx revenuedot import owners --rc-project proj... --to https://revenuedot.example.com --dry-run
npx revenuedot import owners --rc-project proj... --to https://revenuedot.example.com
```
RevenueCat's customer list leaves some customers out, and an [import from Apple](../guides/app-store.md) creates subscribers RevenueDot never saw in an app, on a new anonymous id. Their subscriptions are complete, but their customers lack the app user id and the attributes integrations match on, such as `$firebaseAppInstanceId` for Google Analytics, `$idfa` and `$fbAnonId` for Meta, and `$email`. `import owners` closes that gap:

1. It lists the project's production App Store and Google Play subscriptions with access in the last 35 days (`--since-days`, or `--all`), with each one's customer (`GET /v2/projects/{project_id}/import/store_chains`).
2. For each, it asks RevenueCat which customer holds it, with [Search subscriptions](https://www.revenuecat.com/docs/api-v2#tag/Subscription/operation/search-subscriptions) by any of its App Store transaction ids or Google Play order ids.
3. It imports those RevenueCat customers with `keep_stored`: their app user ids and attributes, and no events, webhooks or integration deliveries. A newer attribute value RevenueDot already has stays. The catalog and SDK keys are only read, to match ids: nothing in them changes.

With `keep_stored`, RevenueDot's own subscriptions and purchases stand as they are, since RevenueDot may know newer facts than RevenueCat (a refund, auto-renew turned off), and none is added. When RevenueDot holds one of the customer's subscriptions or purchases on a customer no app ever used, that customer is merged into RevenueCat's customer, with its rows, revenue and history. One another app user holds (restored or transferred since the switch) stays with them, whether or not it is in the window, so an import never undoes a transfer. The report counts subscriptions held by the same customer in both systems, adopted ones, ones RevenueCat does not know (bought after the switch), and the ones left alone. `--dry-run` prints the report and writes nothing. Running it again changes nothing.

## Print the cutover plan
```bash
npx revenuedot import plan --to https://revenuedot.example.com --rc-project proj...
```
It asks only for the RevenueDot key, then prints numbered steps for your project: import status, which apps still need store credentials, the notification URL of each app and the forwarding call, the SDK change, the daily re-import, and the final cutover. The same steps are in the [cutover checklist](cutover-checklist.md).

## Google Play purchase tokens
RevenueCat's [API v2](https://www.revenuecat.com/docs/api-v2) gives Google Play order ids, not purchase tokens, and Google's API needs the token. RevenueDot gets tokens in four ways:
1. **Your service account.** After you add it to the app, the next import looks up tokens by order id with Google's orders API.
2. **A CSV file** you pass with `--google-tokens tokens.csv`, for example an export from RevenueCat support.
3. **Google's next renewal notification** for that subscription, which carries the token.
4. **The app's `syncPurchases()`** call, once after the update.

Until a subscription has its token, its key is `needs_token_refresh:<order id>` and the customer **keeps access**. A later import with the token upgrades the row in place.

The CSV needs a header row. Columns are matched by name, case-insensitive, and separated by commas, semicolons or tabs:

| Meaning | Accepted column names |
|---|---|
| Purchase token (required) | `purchase_token`, `token`, `fetch_token` |
| Order id | `order_id`, `orderid`, `store_transaction_id`, `store_subscription_identifier` |
| App user id | `app_user_id`, `rc_original_app_user_id`, `customer_id` |
| Product id | `product_id`, `product_identifier` |

Each row needs the token plus either an order id, or an app user id and a product id. Renewal order ids like `GPA.1234-5678-9012-34567..0` also match their base order id.
```csv
purchase_token,order_id
abcdefghijk.AO-J1Oz...,GPA.3312-8841-2231-55120
```

## The server endpoints it calls
The importer writes through three RevenueDot endpoints and reads one more. They are RevenueDot extensions, not part of RevenueCat's API. You can call them yourself, for example to import from your own database. All take a secret key.

**`POST /v2/projects/{project_id}/import/customers`** takes up to 100 customers per call. It needs the `customer_information:customers:read_write` permission.
```bash
curl -s -X POST https://revenuedot.example.com/v2/projects/$PROJECT_ID/import/customers \
  -H "Authorization: Bearer $SECRET_KEY" -H "Content-Type: application/json" \
  -d '{
  "customers": [{
    "id": "user_123",
    "aliases": ["$RCAnonymousID:0f3c9a..."],
    "first_seen_at": 1719830400000,
    "attributes": [{ "name": "$email", "value": "a@example.com", "updated_at": 1719830400000 }],
    "subscriptions": [{
      "app_id": "app1a2b3c4d", "store": "app_store", "product_identifier": "pro_monthly", "environment": "production",
      "starts_at": 1719830400000, "current_period_starts_at": 1725105600000, "current_period_ends_at": 1727784000000,
      "status": "active", "auto_renewal_status": "will_renew",
      "store_subscription_identifier": "2000000712345678", "original_transaction_id": "2000000612345678"
    }],
    "purchases": [{
      "app_id": "app1a2b3c4d", "store": "app_store", "product_identifier": "lifetime",
      "purchased_at": 1719830400000, "store_purchase_identifier": "2000000512345678", "status": "owned"
    }]
  }]
}'
```
```json
{"object":"import_result","emit_events":false,"customers":[{"id":"user_123","status":"created","subscriptions":1,"purchases":1,"needs_token_refresh":0,"notes":[]}]}
```
- Dates are milliseconds since 1970.
- Subscriptions are keyed the way the stores report them: App Store by `original_transaction_id`, Google Play by `purchase_token` (send it when you have it), others by `store_subscription_identifier`.
- `emit_events` (default `false`): `true` records lifecycle events and queues webhooks as if the purchases just happened.
- `resolve_store_ids` (default `true`): use the app's store credentials, when set, to confirm Apple original transaction ids and look up Google purchase tokens.
- `keep_stored` (default `false`): normally the import writes the source's state of each subscription and purchase, and moves one another customer holds to the imported customer. With `true` it writes only the customer's ids and attributes. When one of the customer's subscriptions or purchases is stored here on a customer no app ever used (seen by no SDK, with only anonymous app user ids), that customer is merged into the imported one, with its rows, revenue and history. Nothing else about subscriptions or purchases changes, and ones not stored here are skipped. `import owners` sets it.
- Each customer's `status` is `created`, `updated` or `merged`. Customers that share an alias with an existing customer merge into one.
- Subscriptions that already ended import as expired, so the expiration job sends nothing for old history.

**`POST /v2/projects/{project_id}/import/apps/{app_id}/public_key`** sets an app's public SDK key to the key your shipped builds use. It needs `project_configuration:apps:read_write`. The key must start with the app type's prefix (for example `appl_` for `app_store`, `goog_` for `play_store`), and no other app may use it.
```bash
curl -s -X POST https://revenuedot.example.com/v2/projects/$PROJECT_ID/import/apps/$APP_ID/public_key \
  -H "Authorization: Bearer $SECRET_KEY" -H "Content-Type: application/json" \
  -d '{"public_key":"appl_AbCdEfGhIjKlMnOp"}'
```
```json
{"object":"public_api_key","id":"pk_app1a2b3c4d","key":"appl_AbCdEfGhIjKlMnOp","environment":"production","app_id":"app1a2b3c4d","created_at":1790798214712}
```

**`GET /v2/projects/{project_id}/import/store_chains`** lists the project's production App Store and Google Play subscriptions in id order, each with its customer's app user ids and `owner_seen_in_app` (false for a customer no app has used, such as one an Apple history import made). `access_since` (milliseconds) keeps those with access since then; pages of up to 1,000 with `limit` and `starting_after`. It needs `customer_information:customers:read`.
```bash
curl -s "https://revenuedot.example.com/v2/projects/$PROJECT_ID/import/store_chains?access_since=1790000000000" -H "Authorization: Bearer $SECRET_KEY"
```
```json
{"object":"list","items":[{"object":"store_chain","id":"sub_7f3k2","store":"app_store","product_identifier":"pro_annual","store_key":"2000000612345678","original_transaction_id":"2000000612345678","store_transaction_id":"2000000712345678","access_ends_at":1798761600000,"customer_id":"cus_a1b2c3","app_user_ids":["$RCAnonymousID:0f1e2d3c4b5a69788796a5b4c3d2e1f0"],"owner_seen_in_app":false}],"next_page":null,"url":"/v2/projects/proj1a2b3c4d/import/store_chains"}
```

**`GET /v2/projects/{project_id}/import/status`** counts what is in the project and how many Google Play subscriptions still wait for a purchase token, and says when the server first recorded an import of customers into the project (`imported_at`, milliseconds, or null; recorded since 2026-10-04). It needs `customer_information:customers:read`.
```bash
curl -s https://revenuedot.example.com/v2/projects/$PROJECT_ID/import/status -H "Authorization: Bearer $SECRET_KEY"
```
```json
{"object":"import_status","customers":1200,"subscriptions":950,"needs_token_refresh":310,"needs_token_refresh_by_app":{"app9l7z3oij":310},"imported_at":1797465600000}
```
The full reference is in [REST API extensions](../../api/extensions.md).

## Use it from code
The package exports `runImport`, `formatReport`, `verifyImport` and `buildPlan`:
```ts
import { formatReport, runImport } from "revenuedot";

const report = await runImport({
  rcKey: process.env.REVENUECAT_API_KEY!, rcProject: "proj1ab2c3d4",
  to: "http://localhost:8787", toKey: process.env.REVENUEDOT_API_KEY!,
  statePath: "./import-state.json",
});
console.log(formatReport(report));
```

## Related
- [Migrate from RevenueCat](README.md)
- [Dual run](dual-run.md)
- [Cutover checklist](cutover-checklist.md)
- [REST API v2](../../api/rest-v2.md)
- [Authentication](../../api/authentication.md)
