---
title: What are the known issues and gaps in RevenueDot?
description: "Known issues as of 2026-12-28: what does not work yet, and the workaround for each."
---

# What are the known issues and gaps in RevenueDot?

The list below is complete as of **2026-12-28**. Real sandbox purchases have run end to end on physical devices for both the App Store (iPhone, 2026-10-02) and Google Play (Pixel 4a via Play internal testing, 2026-12-07), real Stripe test-mode purchases ran on 2026-10-03, and a production app has run RevenueDot beside RevenueCat since 2026-10-02. Each item has a workaround where one exists.

## Stores and purchases
1. **Amazon, Paddle, Roku and Galaxy Store purchases are untested against the real stores.** Their code passes tests against copies of each store's API; the App Store (2026-10-02), Google Play (2026-12-07) and Stripe (2026-10-03) have all completed real end-to-end purchases.
   - Workaround: keep the [dual run](../migrate/dual-run.md) forwarding to your current backend until your numbers match, and report any store edge case you hit. See [Test purchases](test-sandbox-purchases.md).
2. **Nine app types accept receipts:** `app_store`, `mac_app_store`, `play_store`, `amazon`, `stripe`, `paddle`, `roku`, `galaxy` and `test_store`. RevenueCat Billing (`rcb_`) receipts answer HTTP 400, code 7662. App Store, Google Play and Stripe have all run real end-to-end purchases; Amazon, Paddle, Roku and Galaxy Store are verified against their documented API specs.
   - Workaround: none yet.
3. **StoreKit 1 receipts need the App Store in-app purchase key.** Without it, RevenueDot answers HTTP 500, code 7234, so the SDK keeps retrying.
   - Workaround: add the key. For local development only, set the `allow_unsigned_receipts` credential. See [Connect the App Store](../guides/app-store.md).
4. **The App Store app-specific shared secret is stored but not used.** RevenueDot verifies with the in-app purchase key and Apple's signed transactions instead.
   - Workaround: add the in-app purchase key.
5. **USD values can differ slightly from RevenueCat's.** RevenueDot converts at the purchase date's rate from the ECB (about 30 currencies) and the [currency-api](https://github.com/fawazahmed0/exchange-api) (every other currency); RevenueCat uses Open Exchange Rates. The currency-api's history starts on 2024-03-02, so older purchases in currencies the ECB does not publish use that day's rate. Servers upgraded from before 2026-09-30 counted non-USD prices as USD.
   - Workaround: after upgrading, run `pnpm tsx scripts/backfill-usd.ts` (a dry run), then again with `--apply`, to recompute those rows.

## SDK features
6. **Paywalls built in RevenueCat are not imported.** Paywalls, Customer Center, virtual currencies, targeting and experiments work with the stock SDKs, but the importer does not copy RevenueCat paywalls, targeting rules or experiments (item 14).
   - Workaround: rebuild the paywall in the [paywall editor](../guides/paywalls.md), and recreate rules and experiments on the [Targeting and Experiments](../guides/experiments.md) pages.
7. **The stock Android SDK sends some traffic to RevenueCat.** Diagnostics, paywall events and ad events ignore the proxy URL.
   - Workaround: use the RevenueDot Android SDK (`app.revenuedot.purchases:purchases` on Maven Central), which sends them to RevenueDot. See [Android](../sdks/android.md).
8. **The stock web SDK sends analytics events to RevenueCat.**
   - Workaround: configure purchases-js with `flags: { collectAnalyticsEvents: false }`.
9. **Flutter web ignores the proxy URL with the stock SDK.** Flutter on iOS and Android works.
    - Workaround: the RevenueDot Flutter fork fixes it; use it as a git dependency on [revenuedot/purchases-flutter](https://github.com/revenuedot/purchases-flutter).
10. **The unmodified stock RevenueCat SDK reports signature verification FAILED in proxy mode.** The stock SDK pins RevenueCat's public key, whereas RevenueDot Cloud signs every response with its own Ed25519 key (`/.well-known/revenuedot-signing-key`).
    - Workaround: use the published drop-in [RevenueDot SDK](../sdks/README.md) (MIT, same imports) to keep Ed25519 response-signature verification enabled (`VERIFIED`), or turn verification off (never use `ENFORCED`) while staying on the stock RevenueCat SDK. See [signature verification](signature-verification-failed.md) and [Trusted Entitlements](../guides/trusted-entitlements.md).
11. **Resolved on 2026-10-02: the RevenueDot SDKs are published.** Every platform's RevenueDot SDK is on its registry (CocoaPods, Swift Package Manager, Maven Central, npm, OpenUPM, and git tags for Flutter), and its default host, `https://api.revenuedot.app`, is RevenueDot Cloud.
    - Install lines and versions: [SDK guides](../sdks/README.md).

## Webhooks and events
12. **Two event types are never sent:** `TEMPORARY_ENTITLEMENT_GRANT` and `INVOICE_ISSUANCE`, because RevenueDot never has the facts behind them. You can select them in filters. `SUBSCRIBER_ALIAS`, `EXPERIMENT_EXPOSURE` and the funnel types (`FUNNEL_VIEWED`, `FUNNEL_STEP_COMPLETED`, `FUNNEL_PURCHASE`) are sent only to webhooks whose filter names them.
    - Workaround: none needed unless your backend relies on them. See [Webhooks](../guides/webhooks.md).
13. **Webhook payloads leave out `metadata`, and send `renewal_number` only on `REFUND_REVERSED`.** `experiments` is sent for customers in an offering experiment. Every other field matches RevenueCat's sample payloads.
    - Workaround: count renewals in your backend from `RENEWAL` events.

## Migration
14. **Some RevenueCat data is not imported:** paywalls, targeting, experiments and virtual currency balances. Refunded subscriptions import as expired, because RevenueCat's API does not expose the refund. RevenueCat Billing renewals stay with RevenueCat.
    - Workaround: rebuild paywalls in the visual [paywall editor](../guides/paywalls.md), and keep RevenueCat running for RevenueCat Billing customers.
15. **Google purchase tokens are not in RevenueCat's API.** Imported Google subscriptions wait with the key `needs_token_refresh:<order id>` until a token arrives.
    - Workaround: pass `--google-tokens <csv>`, or let renewal notifications and one `syncPurchases()` in the app fill them in. `GET /v2/projects/{project_id}/import/status` counts what is left.

## Self-hosting
16. **Run one server container per database.** Expirations and webhooks are sent by a background job inside each container.
    - Workaround: scale up one container rather than out. There is no high-availability setup yet.

## Related
- [Frequently asked questions](faq.md)
- [Troubleshooting by symptom](troubleshooting.md)
- [What differs from RevenueCat](../migrate/what-differs.md)
