---
title: RevenueDot blog
description: Posts from the RevenueDot team about building RevenueDot Cloud, an open-source backend for in-app purchases that works with the RevenueCat SDK.
date: 2026-09-30
author: RevenueDot team
---

# RevenueDot blog

Posts from the team building RevenueDot, an open-source (AGPL-3.0) backend for in-app purchases and subscriptions that works with the RevenueCat SDK, free to start on [RevenueDot Cloud](https://app.revenuedot.app/signup). Newest first.

## 2026-12-28
- [How to set up Google Play real-time developer notifications](google-play-real-time-developer-notifications.md): the Pub/Sub topic and Publisher role, push vs pull, the message format, `subscriptionsv2` after every notification, OIDC push auth, retries, the domain restricted sharing error, and two backends on one topic.
- [How to build a paywall in Jetpack Compose that passes review](jetpack-compose-paywall.md): what Google Play's subscriptions policy requires on a paywall, from the billed price before any per-month figure to a visible close button, a custom Compose screen with the RevenueDot SDK or Play Billing's offer tokens, a remote paywall with `Paywall`, `PaywallDialog` or `PaywallActivityLauncher`, and testing with license testers.
- [How to add in-app subscriptions to a Kotlin Multiplatform app](kotlin-multiplatform-in-app-subscriptions.md): `purchases-kmp-core` in `commonMain`, why iOS no longer needs CocoaPods or Swift Package Manager, platform keys with `expect`/`actual`, offerings, purchase and restore, a Compose Multiplatform paywall, and how the SDK compares with `kmp-iap` and your own StoreKit 2 and Play Billing code.

## 2026-12-21
- [Migrate from Apphud to an open-source backend (RevenueDot)](migrate-from-apphud.md): what moves, turning Apphud's daily ETL export into a RevenueDot import, importing App Store subscribers from Apple without the export, the SDK swap with the same user ids, notification routing in both directions, and where Apphud is stronger.
- [How to build a paywall in SwiftUI that passes App Review](swiftui-paywall.md): what Apple requires on the screen, Apple's `SubscriptionStoreView` with restore and policy links, recording its purchases with `recordPurchase`, a custom view with store prices and a trial sentence, a remote `PaywallView`, and how to choose.
- [In-app purchases in Capacitor and Ionic: which plugin to use](capacitor-ionic-in-app-purchases.md): `cordova-plugin-purchase`, `@capgo/native-purchases` and `@revenuecat/purchases-capacitor` compared, the server each needs, code side by side, and the native steps people miss, from the In-App Purchase capability to Android's `launchMode`.

## 2026-12-14
- [What happens to in-app purchases when your backend is down](in-app-purchases-when-backend-is-down.md): StoreKit 2 unfinished transactions and `Transaction.updates`, Google Play's three-day acknowledgement rule, the RevenueCat SDK's cache and Offline Entitlements, what RevenueCat's incident reports say, why 5xx beats 4xx, store notification retries, and an eight-step checklist.
- [How to build a paywall in React Native and Expo that passes App Review](react-native-expo-paywall.md): what Apple and Google require on the screen, a custom component with store prices and a full trial sentence, a remote paywall with `presentPaywallIfNeeded` and `RevenueCatUI.Paywall`, what Expo Go can and cannot do, and why App Review sees an empty paywall.
- [Consumable, non-consumable or subscription: which to use](in-app-purchase-types-explained.md): Apple's four in-app purchase types mapped to Google Play one-time products and base plans, what each means for restore, refunds and Family Sharing, prepaid plans, and which types belong on an entitlement.

## 2026-12-07
- [Let users cancel subscriptions in your app](let-users-cancel-subscription-in-app.md): a Manage subscription button on both stores, Apple's in-app sheet, Google Play's deep link and server-side cancel, React Native and Flutter code, why not to depend on `managementURL`, and what to show after a cancellation.
- [Give users free premium access](give-users-free-premium-access.md): App Store offer codes now that in-app promo codes are gone, Google Play promo codes and their limits, granting an entitlement from your server, access for reviewers and testers, and the mistakes that leak premium access.
- [Keep your RevenueCat webhooks when you switch](revenuecat-webhooks-switch-backend.md): what stays the same in the payload and delivery, the three event types RevenueDot does not send, a safe order for the switch, and a handler that avoids double-counting during the overlap.

## 2026-11-30
- [How to link in-app purchases to your user accounts](link-in-app-purchases-to-user-accounts.md): choosing one stable user ID, `logIn` after sign-in, Apple's `appAccountToken` and the Set App Account Token endpoint for offer codes, Google's `obfuscatedAccountId` with a hash, restore rules when two accounts claim one purchase, and how RevenueDot uses the token.
- [App Store and Google Play fees in 2026: 15%, 30% and the new tiers](app-store-google-play-fees-2026.md): Apple's one-year rule and Small Business Program, Google's 10% plus 5% billing fee in the US, UK and EEA, worked examples for a $9.99 subscription, and where a subscription platform's fee sits.
- [In-App Purchase key vs App Store Connect API key vs shared secret](apple-in-app-purchase-key-vs-app-store-connect-api-key.md): what each Apple credential does, which one checks purchases, how to create it, the JWT rules, the deprecated `verifyReceipt` secret, and the mistakes that break validation.

## 2026-11-23
- [Google Play refunds after 3 days: how to acknowledge purchases](google-play-acknowledge-purchases.md): which purchases need acknowledgement (new subscriptions, plan changes, resubscribes, prepaid plans, non-consumables), why pending purchases start the clock later, Node.js server code, `completePurchase` in Flutter, and how to find purchases you missed.
- [How to build a paywall in Flutter that passes App Review](flutter-paywall.md): what Apple and Google require on the screen, a custom widget with store prices and a full trial sentence, a remote paywall with `PaywallView` and `presentPaywallIfNeeded`, how to choose, and how to test.
- [Family Sharing for in-app subscriptions: iOS setup and Android](family-sharing-in-app-subscriptions.md): turning it on (and why it cannot be undone), StoreKit 2 `ownershipType`, the `SUBSCRIBED` and `REVOKE` notifications, keeping shared access out of revenue charts, and a family plan for Google Play.

## 2026-11-16
- [How to sync subscription status to your own backend](sync-subscription-status-to-your-backend.md): why the app alone cannot gate server features, the webhook as a trigger followed by one customer lookup, `logIn` with your own user ID, an Express receiver and SQL table, idempotency, a nightly check, and RevenueDot webhooks.
- [How to check subscription status in StoreKit 2](storekit-2-check-subscription-status.md): `Transaction.currentEntitlements` and `Product.SubscriptionInfo.Status`, the five renewal states, renewal info, SwiftUI's `subscriptionStatusTask`, what the device cannot tell you, and pitfalls developers report.
- [How to submit your first in-app purchase for App Review](submit-first-in-app-purchase-for-review.md): Apple's rule that the first item of each type ships with a new app version, the product states and metadata, rejections under 2.1(b), 3.1.1 and 3.1.2, sandbox purchases during review, a checklist, and how Google Play differs.

## 2026-11-09
- [Leave RevenueCat with a Flutter or React Native app](leave-revenuecat-flutter-react-native.md): what RevenueCat costs a two-store app at $30K to $100K a month, the `setProxyURL` change for Flutter, React Native and Expo, the dual run for both stores, Google Play purchase tokens, and what does not move.
- [How to get App Store transaction history in Node.js](app-store-transaction-history-nodejs.md): the In-App Purchase key, Apple's Node.js library with the V2 endpoint, paging and filters, the 50-per-second rate limit, error `4040010`, and keeping the data current.
- [Google Play pending purchases: how to handle them](google-play-pending-purchases.md): enabling pending purchases, the Kotlin listener, catching payments that clear while the app is closed, server checks and acknowledgement in Node.js, and the slow test cards.

## 2026-11-02
- [Why in-app products fail to load on iOS and Android](in-app-products-not-loading.md): how to log which product failed, the iOS causes from the Paid Apps Agreement to the StoreKit configuration file, the Android causes from testing tracks to `NO_ELIGIBLE_OFFER`, and what empty offerings mean.
- [How to sell credits in an AI app with in-app purchases](sell-credits-in-app-purchases.md): credit packs as consumables, Apple's no-expiry rule, Google's three-day consume rule, a server ledger with Node.js and SQL, refunds, and RevenueDot's in-app currencies.
- [Apple win-back offers: setup, eligibility and StoreKit code](apple-win-back-offers.md): the eligibility rules and limits, setup in App Store Connect, StoreKit 2 code for your own paywall, sandbox tests, what your server sees, and Google Play's developer determined offers.

## 2026-10-26
- [Google Play Billing Library 8: deadline and migration](google-play-billing-library-8-migration.md): the August 31, 2026 deadline and the November 1 extension, the APIs version 8 removed, the Kotlin to change, the RevenueCat and Flutter package versions to pick, and the consumable restore gap.
- [How to look up an in-app purchase by order ID](look-up-purchase-by-order-id.md): where customers find App Store and Google Play order IDs, Apple's Look Up Order ID and Google's Orders API in Node.js, and how to give the purchase back to the right account.
- [What happens if your in-app purchase vendor shuts down](in-app-purchase-vendor-shutdown.md): what Apple and Google keep running, what stops, what Glassfy customers faced, the data a move needs, and six steps to take now.

## 2026-10-19
- [How to export your data from RevenueCat](export-data-from-revenuecat.md): the four RevenueCat exports, what each one holds, why none of the self-service ones carries Google Play purchase tokens, and the order of steps that keeps every subscriber's access during a move.
- [How to handle StoreKit 2 Transaction.updates](storekit-2-transaction-updates.md): start one listener at launch, verify, grant access and then finish, with a complete Swift store class, Ask to Buy, refunds, five common mistakes and what the RevenueCat SDK does for you.
- [How to handle Google Play refunds and chargebacks](google-play-refunds-and-chargebacks.md): the voided purchase notification and the Voided Purchases API, cancel vs revoke vs refund, Node.js code for both signals, and how RevenueDot records each refund.

## 2026-10-02
- [react-native-iap vs expo-iap vs react-native-purchases: which to use](react-native-iap-vs-expo-iap-vs-react-native-purchases.md): what each React Native package does, which ones run in Expo Go, the server each one needs, code side by side, cost, and when each one fits.
- [How to check free trial eligibility on iOS and Android](free-trial-eligibility-ios-android.md): Apple's one-trial-per-group rule, how Google Play filters offers, StoreKit 2 and RevenueCat SDK code, and what the paywall button should say.
- [How to sell a lifetime purchase next to a subscription](lifetime-purchase-and-subscriptions.md): a non-consumable and a one-time product on one entitlement, what to do when a subscriber buys lifetime, refunds, Family Sharing and restore.
- [How to share one subscription across iOS, Android and the web](share-subscription-across-ios-android-web.md): one account ID, one entitlement, what Apple guideline 3.1.3(b) and Google Play's payments policy allow, how to avoid double billing, and where the manage button goes.
- [Restore purchases on iOS and Android: what App Review wants](restore-purchases-ios-android.md): Apple's restore rule, when to call AppStore.sync, queryPurchasesAsync and the three-day rule, restorePurchases vs syncPurchases, and who owns a restored purchase.
- [Flutter in_app_purchase vs purchases_flutter: which to use](flutter-in-app-purchase-vs-purchases-flutter.md): what each package does, the server in_app_purchase needs, code side by side, cost, and when each one fits.
- [Do you still need RevenueCat with StoreKit 2?](storekit-2-vs-revenuecat.md): StoreKit 2 handles purchases on the device. See what it covers, what still needs a server, and how to choose between building, RevenueCat and open source.
- [Subscription app metrics that matter: MRR, churn, LTV and more](subscription-app-metrics.md): the subscription app metrics to track: MRR, churn, trial conversion, LTV and refunds. Plain definitions, worked examples, benchmarks and a link to every chart.
- [How to price a subscription app in 2026: plans, trials, regions](subscription-app-pricing-guide.md): price a subscription app with data: median prices, plans, trial length, regional pricing, price increase consent on both stores, and how to test prices.
- [Paywall A/B testing: what to test, sample size, results](paywall-ab-testing-guide.md): what to test first on a paywall, how many customers each variant needs, how long to run and how to read chance to win, using RevenueDot experiments.
- [How to reduce subscription churn: voluntary and involuntary](reduce-subscription-churn.md): cut subscription churn with a billing grace period, a cancellation flow with an offer, Apple Retention Messaging and win-back campaigns, set up in RevenueDot.
- [Billing grace period and account hold: recover failed renewals](billing-grace-period-and-retry.md): how Apple and Google handle a failed renewal: grace period, billing retry and account hold. See both timelines, the events to watch and how to keep subscribers.
- [Web-to-app funnels: quiz, checkout and app access](web-to-app-funnels.md): how to build a web-to-app funnel: an ad, a quiz, Stripe checkout, then a redemption link that gives the app access, with Meta and TikTok attribution.
- [iOS subscription offer codes: create, redeem and track](ios-subscription-offer-codes.md): how App Store offer codes work for subscriptions: create one-time-use or custom codes, share them, redeem them in your app, and track every redemption.
- [iOS promotional offers: how the signature works and how to sign](ios-promotional-offers-signature.md): promotional offers need a signature from your server. See the seven signed fields, a Node.js example, the StoreKit 2 call and how RevenueDot signs it.
- [Google Play base plans and offers explained for iOS developers](google-play-base-plans-and-offers.md): a Google Play subscription holds base plans and offers. See how they map to iOS groups, products and offers, how eligibility works, and how to buy one.
- [Subscription upgrades and downgrades: iOS levels, Play proration](subscription-upgrades-downgrades.md): how subscription upgrades, downgrades and crossgrades work: iOS subscription groups and levels, Google Play replacement modes, proration, code and events.
- [Test in-app purchases: StoreKit, sandbox, TestFlight and Play](sandbox-testing-in-app-purchases.md): test subscriptions without real money: StoreKit configuration files, sandbox accounts, TestFlight, Play license testers and a Test Store with no store at all.
- [Apple's Retention Messaging API: setup, approval and offers](apple-retention-messaging-api.md): how Apple's Retention Messaging API shows a message or offer on the App Store cancel screen, what approval you need and how to set it up in RevenueDot.
- [Migrate from Adapty to an open-source backend (RevenueDot)](migrate-from-adapty.md): move an app from Adapty to RevenueDot: swap the SDK, re-sync active subscribers from store receipts, reroute store notifications and run both side by side.
- [Migrate from Qonversion to an open-source backend (RevenueDot)](migrate-from-qonversion.md): move an app from Qonversion to RevenueDot: swap the SDK, rebuild the catalog, re-sync active subscribers from receipts and run both backends side by side.
- [Move off Superwall: keep its paywalls or replace them](migrate-from-superwall.md): Superwall is a paywall layer plus a subscription layer. Learn how to move the backend to RevenueDot, replace the paywalls, or do both, and what each path costs.

## 2026-10-01
- [Paywall best practices for 2026: what the data says](paywall-best-practices-2026.md): the pattern that wins in 2026 and the sourced numbers behind each part, with links to seven deep dives.
- [Hard paywall vs freemium: conversion and revenue data](hard-paywall-vs-freemium.md): 10.7% against 2.1% median Day-35 conversion, $3.09 against $0.38 revenue per install, and the refund trade-off.
- [Free trial timeline paywall: why it works and how to build it](free-trial-timeline-paywall.md): the "how your free trial works" timeline, what to write in each step, and how to build it.
- [Apple free trial toggle rejection: what to ship instead (2026)](apple-free-trial-toggle-rejection.md): guideline 3.1.2, what Apple rejects, the guideline numbers that matter, and compliant alternatives.
- [Onboarding quiz before a paywall: steps, order and why it works](onboarding-quiz-before-paywall.md): the Cal AI pattern, with the stages in order and the median step where paywalls appear.
- [Weekly vs annual subscriptions: which earns more in 2026](weekly-vs-annual-subscriptions.md): weekly plans earn 55.5% of revenue, annual leads in health and fitness, and how to show both.
- [Multi-page paywalls vs single page: the 2026 data and layout](multi-page-paywalls.md): 12.41% against 9.07% conversion, a three-page layout, and what RevenueDot supports today.
- [Paywall exit offers: discount after a cancelled purchase](paywall-exit-offers.md): 17% of revenue from abandon offers, the App Store rules, and how to build one.
- [RevenueCat pricing in 2026, explained (and how to pay less)](revenuecat-pricing-explained.md): 1% of all tracked revenue once you pass $2,500, worked bills from $5K to $1M, and the options.
- [Add subscriptions to a SwiftUI app](swiftui-subscriptions-tutorial.md): StoreKit 2 products, the RevenueDot SDK, a paywall, entitlement checks and restore.
- [Flutter in-app purchases and subscriptions](flutter-in-app-purchases-tutorial.md): the RevenueDot SDK for Flutter from install to a tested purchase on iOS, Android and the web.
- [React Native and Expo subscriptions](react-native-expo-subscriptions-tutorial.md): the RevenueDot SDK for React Native in a development build, purchase, restore and testing.
- [Android subscriptions with Google Play Billing](android-google-play-billing-subscriptions.md): Kotlin, base plans, the Play service account, real-time developer notifications and the RevenueDot SDK.
- [App Store Server Notifications V2](app-store-server-notifications-v2.md): setup and every notification type, explained.
- [Server-side in-app purchase validation](server-side-receipt-validation.md): the App Store Server API, Google's subscriptionsv2, and when to build or use a server.
- [Apple refund requests and CONSUMPTION_REQUEST](apple-refund-requests-consumption-info.md): what Apple asks for, the deadline, and how to answer automatically.
- [Selling iOS subscriptions on the web with Stripe](web-checkout-for-ios-apps-stripe.md): the US ruling, the web-to-app flow and unlocking web purchases in the app.
- [Running your own in-app purchase server](self-hosted-in-app-purchase-server.md): for teams that must run their own server.

## 2026-09-30
- [Introducing RevenueDot](introducing-revenuedot.md): what we are building, why, and what it does today.
- [How RevenueCat compatibility works](how-revenuecat-compatible-works.md): the SDK endpoints, the error-code rule that protects purchases, the contract tests, and response signing byte by byte.
- [Migrating from RevenueCat without losing a subscriber](migrating-from-revenuecat-without-data-loss.md): import, keep your public keys, run both side by side, verify, then switch.
- [Run RevenueDot locally in 5 minutes](self-host-revenuedot-in-5-minutes.md): Docker Compose, a seeded project, a first Test Store purchase with `curl` and a webhook to your laptop.
- [Why we forked the RevenueCat SDKs](why-we-forked-the-revenuecat-sdks.md): ten MIT forks, what the patches change, why import names stay the same, and how the forks keep up with upstream.
