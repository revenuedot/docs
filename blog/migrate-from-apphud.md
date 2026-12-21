---
title: "Migrate from Apphud to an open-source backend (RevenueDot)"
description: "Move an app from Apphud to RevenueDot: map Apphud's daily export to an import, swap the SDK, route store notifications and run both until old versions fade."
date: 2026-12-21
author: RevenueDot team
image: /blog/assets/migrate-from-apphud/cover.svg
---

# Migrate from Apphud to an open-source backend (RevenueDot)

You can move an app from Apphud to RevenueDot in five steps: rebuild the catalog, import your active subscribers from Apphud's daily export or from Apple's history, swap the Apphud SDK for the RevenueDot SDK, send store notifications to RevenueDot while Apphud still receives a copy, and switch Apphud off when old app versions are gone. RevenueDot has no Apphud reader, but Apphud's export holds the store ids that RevenueDot's import endpoint needs, so your subscribers do not have to wait for an app update to appear.

This post is for apps that use Apphud today and sell subscriptions on the App Store, Google Play or both, often from one Flutter or React Native codebase. It covers what moves, how to turn Apphud's export into an import, the code that changes, how to route notifications, and where Apphud is stronger. Every fact about Apphud and the stores links its source and was checked on December 21, 2026.

![Five steps to leave Apphud: rebuild the catalog, import subscribers, swap the SDK, route notifications, switch off](assets/migrate-from-apphud/cover.svg)

## The short answer

- **No one-command import.** RevenueDot's `revenuedot import` command reads RevenueCat projects. For Apphud you map its data yourself and send it to RevenueDot's [import endpoint](../docs/migrate/importer.md#the-server-endpoints-it-calls), which takes App Store original transaction ids and Google Play purchase tokens.
- **Apphud's daily export has the ids you need.** Its ETL export includes `original_transaction_id` (the purchase token on Google Play), `user_id`, `product_id`, `expires_at` and `store`, but only on the Expert and Enterprise plans ([Apphud](https://docs.apphud.com/docs/etl-exports)).
- **Without the export, Apple can fill the gap.** RevenueDot can import an app's App Store subscribers from Apple's notification history and by transaction id ([App Store guide](../docs/guides/app-store.md)).
- **Your code changes.** Apphud's `hasPremiumAccess()` becomes a check on the RevenueDot SDK's entitlements, and your webhook handler reads a RevenueCat-shaped payload.
- **Cost.** Apphud is free up to $10,000 of monthly tracked revenue, then Pro costs 0.99% of it with a $49 minimum, and Expert costs 1.19% with a $59 minimum ([Apphud pricing](https://apphud.com/pricing)). RevenueDot Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month.

## What moves from Apphud, and how

Most of an Apphud project is either small enough to rebuild by hand or already lives in the stores. The subscriber list is the only large thing, and the stores can vouch for every row of it.

| Item | How it moves |
|---|---|
| Store products | They stay in App Store Connect and Google Play with the same product ids. RevenueDot can [import them from the stores](../docs/guides/import-products.md) |
| Premium access | Apphud gives premium access to active subscriptions and lifetime purchases ([Apphud](https://docs.apphud.com/docs/checking-subscription-status)). In RevenueDot you create an entitlement, such as `pro`, and attach the same products |
| Paywalls and placements | Rebuild from a RevenueDot [paywall template](../docs/guides/paywalls.md), or keep your own screen |
| Active subscribers | Import from Apphud's export, from Apple's history, or let each customer re-sync when the updated app opens |
| User ids | Reuse the id you passed to Apphud as the app user id in RevenueDot |
| Webhooks and integrations | Create them in RevenueDot at cutover |
| Old charts | Keep Apphud read-only for old reports. RevenueDot charts fill from imported sales and from the day you start |

## How to import subscribers from Apphud's export

Apphud's daily data export writes a gzip-compressed CSV file to your own Amazon S3 or Google Cloud Storage bucket once a day. The first run covers all history Apphud holds, and later runs carry only new rows ([Apphud](https://docs.apphud.com/docs/etl-exports)). Each row is an event, such as a trial start or a renewal, with these columns that matter for a move:

- `user_id`: the public user id, which is the id you gave Apphud.
- `store`: `app_store` or `play_store`.
- `original_transaction_id`: the original transaction id on the App Store, and the purchase token on Google Play.
- `product_id`, `purchased_at`, `expires_at`, `cancelled_at` (the refund date) and `environment`.

Those are the keys the stores use, and they are the keys RevenueDot uses too. RevenueDot's import endpoint, `POST /v2/projects/{project_id}/import/customers`, takes up to 100 customers per call. It keys App Store subscriptions by `original_transaction_id` and Google Play subscriptions by `purchase_token`, and with your store credentials set it confirms each one with Apple or Google ([importer docs](../docs/migrate/importer.md#the-server-endpoints-it-calls)). Imports record no events and send no webhooks by default, so no old renewal is announced as new.

The work is a short script. Keep the production rows, take the latest row for each `original_transaction_id`, and send one customer per `user_id`:

```js
// Turn the latest Apphud export rows into RevenueDot import calls.
// rows: parsed CSV objects from Apphud's ETL export (production only).
const latest = new Map();
for (const r of rows.filter((r) => r.environment === "production")) {
  const prev = latest.get(r.original_transaction_id);
  if (!prev || r.purchased_at > prev.purchased_at) latest.set(r.original_transaction_id, r);
}

const customers = new Map();
for (const r of latest.values()) {
  if (r.subscription_type !== "auto-renewable") continue; // one-time purchases: see below
  const ms = (d) => Date.parse(d);
  const sub = {
    app_id: r.store === "app_store" ? IOS_APP_ID : ANDROID_APP_ID, // RevenueDot app ids
    store: r.store, product_identifier: r.product_id, environment: "production",
    current_period_starts_at: ms(r.purchased_at), current_period_ends_at: ms(r.expires_at),
    // Apple keys by original transaction id, Google by purchase token
    ...(r.store === "app_store"
      ? { original_transaction_id: r.original_transaction_id }
      : { purchase_token: r.original_transaction_id }),
  };
  const c = customers.get(r.user_id) ?? { id: r.user_id, subscriptions: [] };
  c.subscriptions.push(sub);
  customers.set(r.user_id, c);
}

const all = [...customers.values()];
for (let i = 0; i < all.length; i += 100) {
  await fetch(`${REVENUEDOT_URL}/v2/projects/${PROJECT_ID}/import/customers`, {
    method: "POST",
    headers: { Authorization: `Bearer ${SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ customers: all.slice(i, i + 100) }),
  });
}
```

Check the exact value of `subscription_type` in your own file before you filter on it, because the export docs describe the column but do not list its values. Run the script on a test project first and compare ten known customers. We wrote this mapping from Apphud's published column list and have not yet run it against a real Apphud export, so treat it as a starting point.

Add your store credentials to RevenueDot before you import. With an App Store In-App Purchase key and a Google Play service account in place, RevenueDot reads each subscription's current state from the store, so a wrong date in the file does not survive ([importer docs](../docs/migrate/importer.md)).

## No export? Import App Store subscribers from Apple

The ETL export needs Apphud's Expert plan. If you are on Free or Pro, you can still bring your App Store subscribers over before the app update.

**Apple's notification history.** `npx revenuedot import apple` replays the App Store notifications Apple kept for your app and creates every subscriber it finds. Apple's history leaves out yearly subscribers last billed more than 180 days ago who changed nothing since, and one-time purchases older than that ([App Store guide](../docs/guides/app-store.md)).

**Transaction ids from anywhere.** For those older subscribers, give RevenueDot any transaction id of each purchase, with the user id if you have it, and it reads the purchase from Apple ([import by transaction id](../docs/guides/app-store.md#older-yearly-subscribers-import-by-transaction-id)). Your own database may already hold these ids if your server ever received Apphud webhooks.

```bash
# CSV columns: transaction_id,app_user_id (needs the revenuedot CLI 0.3.8 or later)
npx revenuedot import apple --to "$REVENUEDOT_URL" --app "$APP_ID" --transactions ids.csv
```

Google Play has no matching history API, so Android subscribers without an export come over when the updated app calls `syncPurchases()`, or with their next renewal notification when **Track new purchases from server-to-server notifications** is on.

## How to swap the Apphud SDK

You replace Apphud's calls with the RevenueDot SDK. It is published for iOS, Android, Flutter, React Native, Capacitor and more, and on RevenueDot Cloud it needs only your app's key. On iOS, add the Swift package `https://github.com/revenuedot/purchases-ios` at exact version `5.91.0-revenuedot`. The [SDK guides](../docs/sdks/README.md) give the install line for every other platform.

```swift
// Before: Apphud
Apphud.start(apiKey: "YOUR_APPHUD_KEY", userID: currentUser.id)
let isPro = Apphud.hasPremiumAccess()

// After: the RevenueDot SDK (import RevenueCat)
Purchases.configure(withAPIKey: "appl_...", appUserID: currentUser.id)
let customerInfo = try await Purchases.shared.customerInfo()
let isPro = customerInfo.entitlements["pro"]?.isActive == true
```

The Apphud calls come from its [initialization](https://docs.apphud.com/docs/initialization) and [subscription status](https://docs.apphud.com/docs/checking-subscription-status) docs. The RevenueDot SDK is built from RevenueCat's open-source SDK (MIT license), so your code imports `RevenueCat` and calls `Purchases`. It sends every request to RevenueDot and needs no RevenueCat account.

Three details prevent most problems:

1. **Keep the same user id.** Pass the id you gave Apphud in `Apphud.start` or `Apphud.updateUserID` to `configure` or `Purchases.logIn`. Apphud's `logout()` maps to `Purchases.logOut()`. See [customers and app user ids](../docs/concepts/customers-and-app-user-ids.md).
2. **Call `syncPurchases()` once** on the first launch after the update. It sends the device's store purchases to RevenueDot, which covers anyone your import missed.
3. **Replace `hasActiveSubscription()` with an entitlement check.** Apphud says not to use that call if you sell consumables ([Apphud](https://docs.apphud.com/docs/checking-subscription-status)). Attach only subscriptions and lifetime products to `pro` in RevenueDot, and the check above answers the same question as `hasPremiumAccess()`.

## How to route store notifications

During the overlap, both backends need every store notification. Old app versions still talk to Apphud, and the updated app talks to RevenueDot.

**App Store.** App Store Connect holds one production URL and one sandbox URL per app ([Apple](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/enter-server-urls-for-app-store-server-notifications)), so one backend has to sit in front and pass a copy to the other. You can do it either way round:

- **RevenueDot in front.** Copy Apphud's notification URL from its settings, paste it into the RevenueDot app's **Forward notifications** field, and set both App Store Connect URLs to RevenueDot's, version 2. RevenueDot stores each notification, forwards the raw body and never lets forwarding delay its answer to Apple.
- **Apphud in front.** Keep Apphud's URL in App Store Connect and paste RevenueDot's URL into Apphud's field named "Proxy App Store Server Notifications to this URL" ([Apphud](https://docs.apphud.com/docs/server-notifications)).

We prefer RevenueDot in front, because at cutover you clear one field instead of editing App Store Connect. Send a sandbox purchase and check that both dashboards show it, since neither path has been tested end to end against Apphud's own endpoint by us.

**Google Play.** Apphud's setup asks you to enable the Pub/Sub API in your Google Cloud project, then gives you a topic to paste into Play Console, and its docs say you can forward notifications by creating a push subscription with your own URL ([Apphud](https://docs.apphud.com/docs/server-notifications)). A Pub/Sub topic can have many subscriptions, and each one receives every message ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/subscriber)). Add a push subscription that points at RevenueDot's Google notification URL, and both backends receive everything.

## How to run both side by side

Run both for at least one billing cycle of your longest plan, and keep your production logic on Apphud's webhooks until you switch. The [dual-run guide](../docs/migrate/dual-run.md) has the full recipe; for Apphud it comes down to five steps:

1. Turn on **Track new purchases from server-to-server notifications** for each store app in RevenueDot.
2. Point a RevenueDot webhook at an endpoint that only logs. RevenueDot sends RevenueCat's payload shape with event types such as `INITIAL_PURCHASE`, `RENEWAL`, `CANCELLATION` and `EXPIRATION`, so deduplicate on `event.id` ([webhooks](../docs/guides/webhooks.md)).
3. Do not send RevenueDot's webhooks to the handler that Apphud already feeds, or your server counts each purchase twice.
4. Compare ten known customers in both dashboards: entitlement, product and expiry date.
5. Cut over when old versions are a small share of active users. Create the real webhooks, remove the forward, and switch Apphud off.

The [cutover checklist](../docs/migrate/cutover-checklist.md) lists the last steps.

## Where Apphud is stronger

Apphud is a hosted service with a longer production history, and some of its plans include tools RevenueDot handles differently.

| Area | Apphud | RevenueDot |
|---|---|---|
| Source code | Hosted backend, SDKs on GitHub | Server and dashboard open source (AGPL-3.0), SDKs MIT |
| Paywalls | No-code paywall builder on every plan; A/B tests from Pro ([Apphud pricing](https://apphud.com/pricing)) | Eleven templates, a visual editor and experiments on Pro |
| Webhooks | Server-to-server webhooks on Expert ([Apphud pricing](https://apphud.com/pricing)) | Webhooks on Pro |
| Raw data | ETL exports and an Analytics API on Expert | Scheduled exports and a full export on Pro |
| Track record | Years of production traffic | Younger; real sandbox purchases tested on a physical iPhone and a Pixel |

Our [RevenueDot vs Apphud comparison](https://revenuedot.app/compare/revenuedot-vs-apphud) has the full table with sources, and the [Apphud alternative](https://revenuedot.app/apphud-alternative) page shows the cost at each revenue level.

## Do it with RevenueDot

1. [Create an account](https://app.revenuedot.app/signup) and add your store credentials ([connect your app](../docs/getting-started/connect-your-app.md)).
2. Import products from the stores and create the `pro` entitlement and an offering.
3. Import subscribers from Apphud's export, or from Apple's history and transaction ids.
4. Ship the app update with the RevenueDot SDK and one `syncPurchases()` call.
5. Route notifications, compare for a cycle, then cut over.

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. New apps install the [RevenueDot SDK](../docs/sdks/README.md), whose code says `import RevenueCat` because it is built from RevenueCat's MIT SDK, and it needs no RevenueCat account. You can leave at any time with a [full export](https://revenuedot.app/docs/guides/audit-retention-and-exports).

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month. See [pricing](https://revenuedot.app/pricing) and the [subscription revenue calculator](https://revenuedot.app/tools/subscription-revenue-calculator).

## FAQ

### Can RevenueDot import my Apphud data?

Not with one command. RevenueDot's importer reads RevenueCat projects. Apphud's daily ETL export, on its Expert and Enterprise plans, holds each purchase's original transaction id or Google Play purchase token and the user id, and you can send those to RevenueDot's import endpoint with a short script.

### Will my subscribers lose access during the move?

Not if both backends receive store notifications until old app versions fade out. Imported subscribers have access in RevenueDot from day one, and anyone the import missed gets access when the updated app calls `syncPurchases()`.

### Can I keep my Apphud user ids?

Yes. Pass the same id to `Purchases.configure` or `Purchases.logIn` in the RevenueDot SDK, and use it as the customer id in the import. Purchases follow the id, not the device.

### Do I need Apphud's Expert plan to migrate?

Only for the ETL export. On Free or Pro, import App Store subscribers from Apple's notification history and by transaction id, and let Android subscribers re-sync from the updated app or their next renewal.

### How much does Apphud cost compared with RevenueDot?

At $50,000 of monthly tracked revenue, Apphud Pro's 0.99% is $495 a month and RevenueDot Pro is $200. At $100,000 they are $990 and $450. Both cost $0 up to $10,000 ([Apphud pricing](https://apphud.com/pricing), [RevenueDot pricing](https://revenuedot.app/pricing)).

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
