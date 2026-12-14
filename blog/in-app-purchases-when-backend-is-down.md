---
title: "What happens to in-app purchases when your backend is down"
description: "When your purchase server is down, Apple and Google still charge the customer. See what StoreKit, Play Billing and the RevenueCat SDK do, and how to keep access."
date: 2026-12-14
author: RevenueDot team
image: /blog/assets/in-app-purchases-when-backend-is-down/cover.svg
---

# What happens to in-app purchases when your backend is down

When the server behind your in-app purchases is down, the customer is still charged. Apple and Google complete the payment on the device, so the money is safe, and the purchase waits on the phone until your server confirms it. The risk is in the gap: an app that cannot reach its server may not unlock what the customer paid for, and on Google Play a purchase that nobody acknowledges within three days is refunded. A backend that answers 5xx during an outage, and an app that keeps unfinished purchases and retries them, closes that gap.

This post is for teams that sell subscriptions on both stores, often from one Flutter, React Native or Expo codebase, and want to know what really happens on the day their purchase server, the store or their vendor has a bad hour. It covers what each store does, what the RevenueCat SDK does, what RevenueCat has published about past incidents, and a checklist. Every fact about Apple, Google and RevenueCat links its source and was checked on December 14, 2026. If you want to know what happens when a vendor closes for good, read [What happens if your in-app purchase vendor shuts down](in-app-purchase-vendor-shutdown.md) instead.

![A timeline of a purchase during an outage: the store charges the customer, the purchase waits on the device, the server answers 5xx and the SDK retries, then access is confirmed when the server is back](assets/in-app-purchases-when-backend-is-down/cover.svg)

## The short answer

- **Apple keeps the purchase until you finish it.** A StoreKit 2 transaction stays unfinished until your app calls `finish()`, and Apple says to finish only after you deliver the content ([Apple](https://developer.apple.com/documentation/storekit/transaction/finish%28%29)). Unfinished transactions come back through `Transaction.updates` at the next launch ([Apple](https://developer.apple.com/documentation/storekit/transaction/updates)).
- **Google gives you three days.** A Google Play purchase that your app or server does not acknowledge within three days is refunded and revoked ([Android Developers](https://developer.android.com/google/play/billing/integrate)).
- **The RevenueCat SDK retries and can grant access on the device.** When RevenueCat's servers do not respond as expected, its SDK can check the store's purchases on the device and grant entitlements for a while, with limits ([RevenueCat](https://www.revenuecat.com/docs/customers/customer-info)).
- **The status code decides what happens.** A 5xx tells the SDK to keep the purchase and retry. A 4xx tells it the purchase is bad and can be finished. See [How RevenueCat compatibility works](how-revenuecat-compatible-works.md).
- **Store notifications are retried.** Apple retries version 2 notifications five times over about a week ([Apple](https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications)), and Pub/Sub keeps an undelivered Google message for 7 days by default ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/subscription-properties)).

## What Apple does when your server is unreachable

On iOS the payment sheet belongs to Apple. When the customer confirms, Apple charges them and StoreKit hands your app a signed transaction. Nothing in that step needs your server.

What needs your server is the next step: checking the transaction and recording who owns it. Apple's rule for that step is simple. You call `finish()` "after you deliver the purchased content or enable the purchased service" ([Apple](https://developer.apple.com/documentation/storekit/transaction/finish%28%29)). A transaction stays unfinished until you do ([Apple](https://developer.apple.com/documentation/storekit/transaction/unfinished)).

That rule is what makes an outage survivable. If your app cannot reach your server, it should not call `finish()`. Apple then keeps the transaction, and the `Transaction.updates` listener receives unfinished transactions "once, immediately after the app launches" ([Apple](https://developer.apple.com/documentation/storekit/transaction/updates)). You can also read them at any time from `Transaction.unfinished`. So the next time the customer opens the app, the purchase comes back, and your app can try the server again.

The mistake to avoid is finishing first. If your code calls `finish()` before the server has recorded the purchase, and the server is down, the customer is charged and the store will not send that transaction to your listener again. You can still find it later in the customer's history, but the automatic path is gone. Our post on [StoreKit 2 Transaction.updates](storekit-2-transaction-updates.md) shows the right order in a complete Swift class.

## What Google does when your server is unreachable

Google Play works the same way at the start. The customer pays, and the Play Billing Library tells your app through `PurchasesUpdatedListener`. Google lists a lost connection as a normal case: the customer can get Google's confirmation while "their device loses network connectivity before their device and your app receives notification of the purchase" ([Android Developers](https://developer.android.com/google/play/billing/integrate)). Its advice is to call `queryPurchasesAsync()` when the app resumes, so purchases you missed show up again.

The difference is the deadline. Google says purchases must be acknowledged "within three days so that the purchase isn't automatically refunded" and revoked (same source). A short outage does not come close to that. An outage that lasts a weekend, or a bug that makes your server reject good purchases, can. Our post on [acknowledging Google Play purchases](google-play-acknowledge-purchases.md) explains which purchases need it and how to find ones you missed.

## What the RevenueCat SDK does

Most apps do not call StoreKit or Play Billing by hand. They use an SDK, and many use the RevenueCat SDK, so its behavior during an outage is what their customers see. RevenueCat documents three pieces.

**It caches customer info.** RevenueCat says the SDK caches the customer's subscription status, so customers who unlocked an entitlement keep it without a network connection, and it refreshes the cache when it is older than five minutes ([RevenueCat](https://www.revenuecat.com/docs/customers/customer-info)). A customer who already had Pro keeps Pro.

**It keeps new purchases and sends them later.** The same page says that during an outage "all purchases are recorded and will be processed" by RevenueCat's servers once they are back online, and that those purchases will not appear in charts and webhooks until then.

**It can grant access on the device.** RevenueCat calls this Offline Entitlements. When its servers "don't respond as expected", the SDK verifies the store's purchases on the device and grants entitlements temporarily. RevenueCat lists the limits: purchases are not recognized across platforms while it is on, it does not work for one-time purchases, and it turns off when the servers answer successfully again (same source).

Those limits matter for a two-store app. A customer who bought on iPhone and opens your app on an Android tablet during an outage will not get access from the device alone. A customer with a lifetime purchase is also outside the offline path.

## What RevenueCat has published about past incidents

RevenueCat publishes incident reports on its status page, and they show how a hosted backend handles a store outage. We quote only what the reports say.

- **January 2020, Apple's receipt endpoint.** RevenueCat's [post-mortem](https://www.revenuecat.com/blog/engineering/post-mortem-2020-01-24-app-store-outage) says Apple's `verifyReceipt` endpoint failed for several hours. Customers could pay, but apps could not unlock content because the purchases could not be validated. RevenueCat granted temporary entitlements, then re-sent the receipts Apple had failed to validate and replayed the purchases.
- **January 29, 2024, Apple's servers.** The [incident report](https://status.revenuecat.com/incidents/zggtf6gsz2tv) says server-side validation failed while Apple's servers were down, that "all purchases are recorded" and would be reprocessed, and that SDKs with Offline Entitlements let purchases work in the app. It ends with "no data has been lost" and webhooks sent afterward.
- **July 26 and 27, 2026, Apple's receipt server.** The [incident report](https://status.revenuecat.com/incidents/v1qb0qv3scql) says RevenueCat granted new buyers a temporary entitlement of up to 24 hours, then replayed the purchases, so each one became a regular purchase or expired.

Two lessons hold for any backend. First, the store itself can be the outage, not your vendor. Second, the outcome depends on the purchase staying on the device and being replayed, not on the server being perfect.

## Why the status code is the whole game

When your server fails, the answer it sends decides whether the purchase survives. The RevenueCat SDK keeps a purchase and retries when the server answers with a 5xx. When the server answers with a 4xx, it treats the purchase as permanently bad and finishes it. A server that returns 400 because of its own bug can therefore make a paying customer lose a purchase.

We explain the rule, with links to the SDK source, in [How RevenueCat compatibility works](how-revenuecat-compatible-works.md), and list every RevenueDot error code with its status in [4xx or 5xx on receipts](../docs/help/receipt-errors-4xx-vs-5xx.md). If you run your own server, check this before anything else. Your load balancer, your framework's error handler and your validation library should all turn unexpected failures into a 5xx.

## What happens to store notifications

Your server also learns about renewals, cancellations and refunds from store notifications. Those arrive whether or not the app is open, so an outage on your side means missed messages unless the store retries.

| | Apple App Store Server Notifications V2 | Google Play real-time developer notifications |
|---|---|---|
| Success | HTTP 200 to 206 | A 102, 200, 201, 202 or 204 from your push endpoint |
| Retries | Five retries, at 1, 12, 24, 48 and 72 hours after the previous attempt, in production only | Pub/Sub resends until you acknowledge, with a backoff of up to 60 seconds after repeated failures |
| How long | About a week of retries | Default retention is 7 days, up to 31 days |
| Recovery | The Get Notification History endpoint, for the past 180 days in production | The Play Developer API, which returns a purchase's current state |
| Source | [Apple](https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications), [history](https://developer.apple.com/documentation/appstoreserverapi/get-notification-history) | [Pub/Sub push](https://docs.cloud.google.com/pubsub/docs/push), [retention](https://docs.cloud.google.com/pubsub/docs/subscription-properties) |

Apple also says that after an outage you "can always get up-to-date transaction information" from the App Store Server API ([Apple](https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications)). In the sandbox, Apple sends each notification only once, so a sandbox test will not show you the retries.

## What RevenueDot does during an outage

RevenueDot is built on the same contract, so the RevenueCat SDK behaves the same way in front of it. Three facts are in our code and docs today.

- **It answers 5xx, never 4xx, for its own failures.** Anything unexpected becomes HTTP 500, and a store that is down or slow becomes HTTP 503. Only a receipt that can never be valid gets a 4xx ([4xx or 5xx on receipts](../docs/help/receipt-errors-4xx-vs-5xx.md)).
- **It serves the mapping that Offline Entitlements needs.** The SDK caches a product-to-entitlement mapping from `GET /v1/product_entitlement_mapping`. When the server answers 5xx and no customer info is cached, the SDK computes access on the device from the store's purchases, and the purchase stays unfinished until the server is back. A contract test runs both SDKs' offline logic against the mapping ([offline entitlements guide](../docs/guides/offline-entitlements.md)).
- **It never grants access it has not verified on the server.** RevenueDot does not send RevenueCat's `TEMPORARY_ENTITLEMENT_GRANT` event, because it does not trust a purchase token it could not check. During a store outage the SDK's offline path keeps the customer's access instead.

What RevenueDot does not have is years of production history. RevenueCat has run through store outages since 2020 and publishes what happened each time. RevenueDot launched in 2026, so judge it by the code, which is open source on [GitHub](https://github.com/revenuedot/revenuedot), and by a test in your own sandbox.

## A checklist for your app

1. **Finish only after the server confirms.** Never call `finish()` or acknowledge a purchase before your backend has recorded it.
2. **Listen at launch.** Start `Transaction.updates` when the app launches, and call `queryPurchasesAsync()` in `onResume()` on Android.
3. **Return 5xx for your own failures.** Test it: stop your database in staging, make a sandbox purchase, and check that the app does not finish it.
4. **Keep the cache on.** Do not clear the SDK's customer info cache at launch. A customer who had access should keep it.
5. **Do not gate on a live call.** Unlock features from the SDK's cached state, and refresh it in the background.
6. **Answer store notifications quickly.** Return 200 as soon as the message is stored, and process it after.
7. **Plan the recovery.** Know how you will fetch Apple's notification history and Google's purchase state after a long outage.
8. **Watch the right number.** Alert on a rise in 5xx answers to purchase requests, not only on server uptime.

## Do it with RevenueDot

1. [Create an account](https://app.revenuedot.app/signup) and a project. Building and testing are free, no card needed.
2. Connect the [App Store](../docs/guides/app-store.md) and [Google Play](../docs/guides/google-play.md), and set the store notification URLs.
3. Install the [RevenueDot SDK](../docs/sdks/README.md), or point the RevenueCat SDK's proxy URL at `https://api.revenuedot.app`, as in [Connect your app](https://revenuedot.app/docs/getting-started/connect-your-app).
4. Read [What happens to my customers' access when RevenueDot is down?](../docs/guides/offline-entitlements.md) and test it in sandbox.
5. If you are moving from RevenueCat, run both side by side with the [dual-run guide](../docs/migrate/dual-run.md), and compare the two in [RevenueDot vs RevenueCat](https://revenuedot.app/compare/revenuedot-vs-revenuecat).

To see what each option costs at your size, try the [RevenueCat fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator) or read the [pricing page](https://revenuedot.app/pricing). Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. [Start for free](https://app.revenuedot.app/signup).

## FAQ

### Does a customer get charged if my server is down?

Yes. Apple and Google charge the customer on the device, without your server. The purchase then waits, unfinished, until your app reports it to a server that confirms it.

### Will Google Play refund a purchase if my server is down?

Only if nobody acknowledges it within three days. Google refunds and revokes purchases that are not acknowledged in that time ([Android Developers](https://developer.android.com/google/play/billing/integrate)). A short outage is safe if your app retries when the server comes back.

### What happens to RevenueCat purchases during an outage?

RevenueCat says purchases are recorded and processed once its servers are back, and that its SDK can grant entitlements on the device in the meantime, except for one-time purchases and across platforms ([RevenueCat](https://www.revenuecat.com/docs/customers/customer-info)).

### Does Apple resend App Store Server Notifications?

Yes, in production. Apple retries a version 2 notification five times, at 1, 12, 24, 48 and 72 hours after the previous attempt, and keeps 180 days of history you can fetch ([Apple](https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications)).

### Should my server return 400 or 500 when a receipt check fails?

Return a 5xx for anything that might work later, such as a store timeout or your own bug. Return a 4xx only when the receipt can never be valid. See [4xx or 5xx on receipts](../docs/help/receipt-errors-4xx-vs-5xx.md).

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
