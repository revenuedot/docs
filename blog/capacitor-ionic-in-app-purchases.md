---
title: "In-app purchases in Capacitor and Ionic: which plugin to use"
description: "Compare the Capacitor in-app purchase plugins: cordova-plugin-purchase, @capgo/native-purchases and purchases-capacitor. What each does, the server each needs, and code."
date: 2026-12-21
author: RevenueDot team
image: /blog/assets/capacitor-ionic-in-app-purchases/cover.svg
---

# In-app purchases in Capacitor and Ionic: which plugin to use

To sell subscriptions in a Capacitor or Ionic app, you pick one of three kinds of plugin. `cordova-plugin-purchase` and `@capgo/native-purchases` talk to StoreKit and Google Play Billing and leave checking each purchase to a server you choose. `@revenuecat/purchases-capacitor` talks to a backend that checks purchases, tracks entitlements and sends webhooks for you, either RevenueCat or an open-source backend such as RevenueDot. All three run only in the iOS and Android apps, not in a browser, and none of them makes a subscription app safe without a server behind it.

This post is for teams that ship one web codebase to the App Store and Google Play with Capacitor, often with Ionic, Angular, React or Vue, and want subscriptions on both stores. It covers what each plugin does, the server each needs, code side by side, the native setup steps people miss, and how to choose. Every fact about the plugins, Apple and Google links its source and was checked on December 21, 2026.

![Three Capacitor plugins compared: cordova-plugin-purchase, @capgo/native-purchases and purchases-capacitor, with the server each one needs](assets/capacitor-ionic-in-app-purchases/cover.svg)

## The short answer

- **cordova-plugin-purchase** works in Capacitor and Cordova, covers the App Store, Google Play and Braintree, and recommends a receipt validation server for subscriptions ([GitHub](https://github.com/j3k0/cordova-plugin-purchase)). For Capacitor it installs as `capacitor-plugin-cdv-purchase` (version 13.20.1, MIT).
- **@capgo/native-purchases** uses StoreKit 2 and Google Play Billing directly, returns the JWS and purchase tokens your server checks, and follows Capacitor's major version, so version 9 is for Capacitor 9 ([GitHub](https://github.com/Cap-go/capacitor-native-purchases)). It is licensed MPL-2.0.
- **@revenuecat/purchases-capacitor** needs Capacitor 8 or later, iOS 15 and Android 7, and Swift Package Manager on iOS ([GitHub](https://github.com/RevenueCat/purchases-capacitor)). It sends purchases to a backend that verifies them, which can be RevenueCat or RevenueDot.
- **None of them runs on the web.** RevenueCat's plugin rejects calls in a browser unless you turn on mock results (same source), and Capgo's plugin mocks purchase calls on the web for development.
- **Two native steps break most first builds:** the In-App Purchase capability in Xcode, and the Android activity's `launchMode`.

## What each plugin does

The three plugins split along one line: does the plugin stop at the device, or does it come with a backend that tracks who owns what?

| | cordova-plugin-purchase | @capgo/native-purchases | purchases-capacitor |
|---|---|---|---|
| Install for Capacitor | `capacitor-plugin-cdv-purchase` | `@capgo/native-purchases` | `@revenuecat/purchases-capacitor` |
| License | MIT | MPL-2.0 | MIT |
| Capacitor versions | 6, 7 and 8 ([npm](https://www.npmjs.com/package/capacitor-plugin-cdv-purchase)) | Matches the plugin's major version | 8 and 9 |
| Stores | App Store, Google Play, Braintree | App Store, Google Play | App Store, Google Play |
| Checks purchases | Your server or Iaptic's service | Your server | The backend it talks to |
| Entitlements across devices | You build it | You build it | Built in |
| Remote paywalls | No | No | Yes, with `@revenuecat/purchases-capacitor-ui` |
| Webhooks and charts | You build them | You build them | From the backend |

Weekly downloads on npm give a rough sense of use. In the week to December 20, 2026, `@revenuecat/purchases-capacitor` had about 438,000 downloads, `@capgo/native-purchases` about 181,000, `cordova-plugin-purchase` about 72,000 and `capacitor-plugin-cdv-purchase` about 21,000 ([npm downloads API](https://api.npmjs.org/downloads/point/last-week/@revenuecat/purchases-capacitor)).

## Option 1: cordova-plugin-purchase

This is the oldest of the three. Its README describes native implementations for both Capacitor and Cordova, with consumables, non-consumables, subscriptions and restore on the App Store and Google Play ([GitHub](https://github.com/j3k0/cordova-plugin-purchase)). It works through events: you register products, listen for `approved`, ask the plugin to `verify`, and `finish` once the purchase is verified.

```ts
import { CdvPurchase, store } from "capacitor-plugin-cdv-purchase";

// A validator URL that checks receipts on a server (yours or Iaptic's)
store.validator = "https://your-server.example.com/validate";

store.register([
  { id: "pro_monthly", platform: CdvPurchase.Platform.APPLE_APPSTORE, type: CdvPurchase.ProductType.PAID_SUBSCRIPTION },
  { id: "pro_monthly", platform: CdvPurchase.Platform.GOOGLE_PLAY, type: CdvPurchase.ProductType.PAID_SUBSCRIPTION },
]);

store.when()
  .approved((transaction) => transaction.verify())
  .verified((receipt) => receipt.finish());

await store.initialize([CdvPurchase.Platform.APPLE_APPSTORE, CdvPurchase.Platform.GOOGLE_PLAY]);

// Later, from the paywall
await store.get("pro_monthly")?.getOffer()?.order();
```

The README says the plugin works in two modes. With receipt validation, ownership comes from a server and "works reliably across all environments". Without it, ownership comes from local device data, and the README calls the functionality limited in test environments ([GitHub](https://github.com/j3k0/cordova-plugin-purchase)). For subscriptions it recommends validation, either a server you write or Iaptic, a hosted service from the plugin's author.

**Pick it when** you also ship a Cordova build, you need Braintree, or you already run Iaptic.

## Option 2: @capgo/native-purchases

Capgo's plugin is a thinner layer over the stores. Its README lists `getProducts()`, `purchaseProduct()`, `restorePurchases()`, `getPurchases()`, `manageSubscriptions()` and an iOS offer code sheet, and says it uses StoreKit 2 on iOS and Google Play Billing on Android ([GitHub](https://github.com/Cap-go/capacitor-native-purchases)).

```ts
import { NativePurchases, PURCHASE_TYPE } from "@capgo/native-purchases";

const { products } = await NativePurchases.getProducts({
  productIdentifiers: ["pro_monthly"],
  productType: PURCHASE_TYPE.SUBS,
});

const result = await NativePurchases.purchaseProduct({
  productIdentifier: "pro_monthly",
  productType: PURCHASE_TYPE.SUBS,
  planIdentifier: "monthly", // Android only: the base plan id
});

// Send these to your server, which asks Apple or Google before granting access
await fetch("/api/verify", {
  method: "POST",
  body: JSON.stringify({ jws: result.jwsRepresentation, token: result.purchaseToken }),
});
```

Two details from the README matter for subscriptions. On Android, `planIdentifier` picks the base plan, and the plugin buys the first offer Google returns for it unless you pass an exact `offerToken`, so pass the token of the offer your paywall showed. By default the plugin finishes and acknowledges purchases itself; set `autoFinishTransactions: false` if you want your server to confirm a purchase before it is finished (same source). Our post on [acknowledging Google Play purchases](google-play-acknowledge-purchases.md) explains why that timing matters.

Your server then does the work a backend would do: verify the JWS with Apple, call Google's `purchases.subscriptionsv2.get` with the token, store the result, and listen to both stores' notifications for renewals and refunds. Our guide to [server-side receipt validation](server-side-receipt-validation.md) covers each step.

**Pick it when** you want a free plugin, you already have a backend, and you are happy to build entitlements, renewals and refunds yourself.

## Option 3: purchases-capacitor with a backend

`@revenuecat/purchases-capacitor` wraps StoreKit and Google Play Billing and "handles purchases, entitlements, and subscription status" ([GitHub](https://github.com/RevenueCat/purchases-capacitor)). Every purchase goes to a backend, which verifies it with the store, records it and answers with the customer's active entitlements. You check one entitlement, such as `pro`, and never look at receipts.

```ts
import { Capacitor } from "@capacitor/core";
import { Purchases } from "@revenuecat/purchases-capacitor";

await Purchases.configure({
  apiKey: Capacitor.getPlatform() === "ios" ? "appl_..." : "goog_...",
});

const offerings = await Purchases.getOfferings();
const aPackage = offerings.current?.availablePackages[0];
if (aPackage) {
  const { customerInfo } = await Purchases.purchasePackage({ aPackage });
  const isPro = customerInfo.entitlements.active["pro"] !== undefined;
}
```

The backend is what you pay for or run. RevenueCat is free under $2,500 of monthly tracked revenue and then charges 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)). The same plugin API also works against RevenueDot, an open-source backend; the next section shows how.

**Pick it when** you sell subscriptions on both stores and want entitlements, renewals, refunds, webhooks and charts without writing a purchase server.

## Native setup steps people miss

These steps apply whichever plugin you choose, because they come from the stores and Capacitor's templates rather than from the plugin.

1. **Add the In-App Purchase capability** to your iOS target in Xcode. RevenueCat's README says App Store purchases need it ([GitHub](https://github.com/RevenueCat/purchases-capacitor)).
2. **Change Android's `launchMode`.** RevenueCat's README says to set the activity's `launchMode` to `standard` or `singleTop`, because other modes can cancel a purchase when Google Play sends the customer to their banking app to verify a payment, and Capacitor's Android template sets `singleTask` (same source).
3. **Use Swift Package Manager on iOS** for `purchases-capacitor`. Capacitor 8 and 9 create SPM projects by default, and older CocoaPods projects need to migrate (same source).
4. **Test on a device, not in the browser.** `ionic serve` and the web build cannot reach StoreKit or Play Billing.
5. **Use store test accounts.** Use a Sandbox Apple Account on iOS and a license tester on Google Play. Our guide to [testing in-app purchases](sandbox-testing-in-app-purchases.md) covers both, and [why in-app products fail to load](in-app-products-not-loading.md) lists the usual causes of an empty product list.

## How to choose

- **You already run a backend for purchases**, or you want no vendor at all: `@capgo/native-purchases`, and plan for the server work in our [validation guide](server-side-receipt-validation.md).
- **You also ship a Cordova app or need Braintree**: `cordova-plugin-purchase`.
- **You sell subscriptions on both stores and want the backend handled**: `purchases-capacitor`, with RevenueCat or RevenueDot behind it.
- **You are not sure yet**: start with `purchases-capacitor` and a Test Store key. You can build the paywall before you have store accounts, and the backend can change later without new app code.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Its Capacitor SDK is built from RevenueCat's MIT-licensed plugin, so the code in option 3 runs as written and needs no RevenueCat account. Install it through an npm alias so the import name stays the same:

```bash
npm install @revenuecat/purchases-capacitor@npm:@revenuedot/purchases-capacitor@13.6.1
npx cap sync
```

On RevenueDot Cloud the SDK already calls RevenueDot, so `configure` with your app's `appl_` or `goog_` key is the only setup. The [Capacitor SDK guide](../docs/sdks/capacitor.md) covers the Test Store, paywalls with `@revenuecat/purchases-capacitor-ui` and self-hosting. To be clear about where this stands: the RevenueDot Capacitor SDK has been built from npm into a Capacitor 8 iOS app, and real sandbox purchases have run end to end against RevenueDot Cloud from native apps on a physical iPhone and a physical Pixel. We have not yet recorded a sandbox purchase from a Capacitor app on a device, so run one on each store before you ship.

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships RevenueCat's `@revenuecat/purchases-capacitor` can keep it and call `await Purchases.setProxyURL({ url: "https://api.revenuedot.app" })` before `configure`, as the [Capacitor guide](../docs/sdks/capacitor.md) shows. Its offerings and customers move with the [importer](../docs/migrate/importer.md). See the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) and the [RevenueCat fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator).

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month. See [pricing](https://revenuedot.app/pricing).

## FAQ

### What is the best in-app purchase plugin for Capacitor?

It depends on whether you have a purchase server. `@capgo/native-purchases` and `cordova-plugin-purchase` talk to the stores and leave verification to your server. `@revenuecat/purchases-capacitor` comes with a backend that verifies purchases and tracks entitlements, which can be RevenueCat or the open-source RevenueDot.

### Can I test in-app purchases with ionic serve?

No. Store purchases need the native iOS or Android app. RevenueCat's plugin rejects calls in a browser unless you turn on mock results, and Capgo's plugin mocks purchase calls on the web for development. Test real purchases on a device with a sandbox account or a license tester.

### Is cordova-plugin-purchase compatible with Capacitor?

Yes. Its README says it has native implementations for both Capacitor and Cordova. For Capacitor, install `capacitor-plugin-cdv-purchase` and run `npx cap sync`; version 13.20.1 supports Capacitor 6, 7 and 8.

### Do I need a server for subscriptions in a Capacitor app?

Yes, for anything beyond one device. A server verifies each purchase with Apple or Google, hears about renewals and refunds through store notifications, and gives access on every device the customer signs in to. You can write it yourself or use a backend such as RevenueCat or RevenueDot.

### Why does my Android purchase get cancelled after a bank check?

Capacitor's Android template sets the activity's `launchMode` to `singleTask`, which can cancel a purchase when Google Play sends the customer to their banking app. Set it to `standard` or `singleTop` in `AndroidManifest.xml` ([GitHub](https://github.com/RevenueCat/purchases-capacitor)).

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
