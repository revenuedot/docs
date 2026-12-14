---
title: "Consumable, non-consumable or subscription: which to use"
description: "Pick the right in-app purchase type on the App Store and Google Play: consumables, non-consumables, auto-renewable and non-renewing subscriptions, prepaid plans, and what each means for restore and refunds."
date: 2026-12-14
author: RevenueDot team
image: /blog/assets/in-app-purchase-types-explained/cover.svg
---

# Consumable, non-consumable or subscription: which to use

Use a **consumable** for things that run out, such as credits, coins or extra lives. Use a **non-consumable** for a permanent unlock, such as "remove ads" or a lifetime Pro plan. Use an **auto-renewable subscription** for ongoing access that bills every week, month or year. Use a **non-renewing subscription** on iOS, or a **prepaid plan** on Google Play, only when access must last a fixed time and stop without a renewal. Pick the type before you create the product, because App Store Connect does not let you change it later.

This post is for developers adding in-app purchases for the first time, often with an AI coding tool, and for teams that sell on both stores from one Flutter, React Native or Expo codebase. It maps Apple's four types to Google Play's products side by side, then explains what each type means for restore, refunds, Family Sharing and your server, and how each one fits products, entitlements and offerings in the SDK. Every fact about Apple, Google and RevenueCat links its source and was checked on December 14, 2026.

![Four product types side by side: consumable, non-consumable, auto-renewable subscription and non-renewing or prepaid, with whether each restores, can be shared with family and unlocks an entitlement](assets/in-app-purchase-types-explained/cover.svg)

## The short answer

- **Consumable:** Apple defines it as a product "that is used once, after which it becomes depleted and must be purchased again" ([Apple](https://developer.apple.com/help/app-store-connect/reference/in-app-purchase-types)). On Google Play it is a consumable one-time product ([Google](https://developer.android.com/google/play/billing/one-time-products)).
- **Non-consumable:** Apple says it "is purchased once and does not expire or decrease with use" (same Apple page). Google says it is "permanently associated with the user's account, and cannot be purchased again" (same Google page).
- **Auto-renewable subscription:** it "renews automatically unless cancelled by the user" ([Apple](https://developer.apple.com/help/app-store-connect/reference/in-app-purchase-types)). On Google Play it is a subscription with an auto-renewing base plan ([Google](https://developer.android.com/google/play/billing/subscriptions)).
- **Non-renewing subscription:** an Apple type for "a service with a limited duration" that "does not renew automatically" (same Apple page). Your app must track the end date and restore it itself ([Apple](https://developer.apple.com/documentation/storekit/restoring-purchased-products)). The closest Google Play match is a prepaid base plan.
- **Most apps need two types.** A subscription for Pro access, plus a non-consumable for lifetime or a consumable for credits.

## The types side by side

Apple has four types. Google Play has two product families, one-time products and subscriptions, and each family has variants that cover the same ground.

| What you sell | App Store type | Google Play product | Renews? | Restores on a new device? | Family Sharing (Apple) |
|---|---|---|---|---|---|
| Credits, coins, extra lives | Consumable | One-time product, consumed after use | No | No, it is used up | No |
| Remove ads, lifetime Pro, a level pack | Non-consumable | One-time product, never consumed | No | Yes | Yes, if you turn it on |
| Monthly or yearly Pro access | Auto-renewable subscription | Subscription, auto-renewing base plan | Yes | Yes | Yes, if you turn it on |
| A 30-day pass, a season ticket | Non-renewing subscription | Subscription, prepaid base plan | No | iOS: your app must do it. Google: yes | No |

The restore column comes from StoreKit 2. Apple's `Transaction.currentEntitlements` lists every non-consumable, the latest transaction of each active auto-renewable subscription and the latest transaction of each non-renewing subscription. Consumables and refunded products do not appear ([Apple](https://developer.apple.com/documentation/storekit/transaction/currententitlements)). Note the non-renewing row: StoreKit returns the transaction "including finished ones", so it does not tell you whether the pass has ended. Your code has to work that out.

The Family Sharing column comes from App Store Connect Help. Apple says Family Sharing is supported for "auto-renewable subscriptions and non-consumable In-App Purchases", and "once you turn on Family Sharing for an In-App Purchases in App Store Connect, you can't turn it off" ([Apple](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/turn-on-family-sharing-for-in-app-purchases)). Our [Family Sharing post](family-sharing-in-app-subscriptions.md) covers the rest.

## How to choose, one question at a time

Ask these questions in order. The first answer that fits gives you the type.

1. **Does the customer use it up?** If a purchase is spent, like 100 AI credits or 500 gems, it is a consumable. Keep the balance on your server, not on the phone. Our post on [selling credits](sell-credits-in-app-purchases.md) shows the ledger.
2. **Does it last forever?** If buying it once should unlock something for good, it is a non-consumable. A lifetime plan sold next to a subscription is one, and our [lifetime post](lifetime-purchase-and-subscriptions.md) shows how to put both on one entitlement.
3. **Should it bill again on its own?** If yes, it is an auto-renewable subscription. This is the right type for nearly every "Pro" plan. The store handles renewals, billing retries, upgrades and cancellations.
4. **Must it stop at a fixed date with no renewal?** Only then use a non-renewing subscription on iOS or a prepaid plan on Google Play. A conference app that sells a pass for one event is a good fit. A "monthly plan that does not auto-renew" usually is not, because customers forget to buy it again.

Pick carefully on iOS, because the type is fixed once the product exists. Apple's forums have years of threads from developers who created the wrong type, for example a lifetime product made as a subscription ([Apple Developer Forums](https://developer.apple.com/forums/thread/13566)). The fix is a new product with a new ID. Google Play is looser for one-time products: a product is consumable only because your code consumes it, so the choice lives in your code. A subscription and a one-time product are still separate kinds on Google Play.

## What each type means for your code

### Consumables

On Google Play, a consumable must be consumed after you deliver it, or the customer cannot buy it again. Google's purchase flow ends with "for consumable products, consume the purchase so that the user can buy the item again", and every purchase must be acknowledged or consumed "within three days so that the purchase isn't automatically refunded" ([Google](https://developer.android.com/google/play/billing/integrate)). On iOS, StoreKit forgets a consumable once you finish its transaction, so the device cannot restore it. Your server's record is the only proof that the customer bought it.

### Non-consumables

On Google Play you acknowledge a non-consumable and never consume it. If you consume it by mistake, it stops showing as owned and the customer can pay for it twice. On iOS it comes back on every device through `Transaction.currentEntitlements`, and Apple expects a Restore Purchases button. Our [restore guide](restore-purchases-ios-android.md) covers what App Review checks.

### Auto-renewable subscriptions

This type needs the most server work, because the important events happen while the app is closed: renewals, failed payments, refunds and cancellations. Apple sends them as App Store Server Notifications and Google sends them as real-time developer notifications. If your app sells subscriptions on both stores, you need a server that hears both and keeps one answer per customer. Our post on [server-side validation](server-side-receipt-validation.md) explains what that server does.

### Non-renewing subscriptions and prepaid plans

On iOS, Apple puts the whole job on your app. Its restore guide says that for non-renewing subscriptions "your app is responsible for the restoration process" ([Apple](https://developer.apple.com/documentation/storekit/restoring-purchased-products)). Its billing guide adds that your app must notice when the pass is about to expire and ask the customer to buy it again ([Apple](https://developer.apple.com/documentation/storekit/handling-subscriptions-billing)). In practice you store each pass with its end date on your server, against the customer's account.

Google Play's prepaid plans are easier, because they are real subscriptions with an expiry time. Google says prepaid plans "do not automatically renew upon expiration", and the customer extends them with a top-up. You must acknowledge both the first purchase and every top-up. A plan of one week or longer has three days, and a shorter plan has less time. If you miss a top-up's window, Google revokes and cancels the remaining subscription and refunds the customer ([Google](https://developer.android.com/google/play/billing/subscriptions)).

## Refunds work the same way for every type

Both stores can refund any type, and your app must take access away when they do. Apple sends a `REFUND` notification and removes the product from `Transaction.currentEntitlements` ([Apple](https://developer.apple.com/documentation/storekit/transaction/currententitlements)). Google lists refunded and charged-back purchases in its Voided Purchases API for 30 days ([Google](https://developers.google.com/android-publisher/voided-purchases)). For a consumable, decide what a refund does to credits the customer already spent. Our posts on [Apple refund requests](apple-refund-requests-consumption-info.md) and [Google Play refunds](google-play-refunds-and-chargebacks.md) cover both stores.

## How the types map to products, entitlements and offerings

The RevenueCat SDK, and the RevenueDot SDK built from it, use three ideas that sit on top of the store types.

- **A product** is one store product, for example `pro_monthly` in App Store Connect or `pro:monthly` (subscription and base plan) on Google Play.
- **An entitlement** is the access your app checks, for example `pro`. You attach every product that grants Pro access to it.
- **An offering** is the set of packages a paywall shows, such as monthly, annual and lifetime.

The rule that trips people up is which types belong on an entitlement. Attach subscriptions and non-consumables. Do not attach consumables. RevenueCat's docs warn that a consumable attached to an entitlement makes RevenueCat "report that entitlement as unlocked (forever), even after one purchase" ([RevenueCat](https://www.revenuecat.com/docs/platform-resources/non-subscriptions)). A credit pack still goes in an offering, so the paywall can sell it. You read its purchases from customer info instead of from the entitlement.

The check in your app is the same for every type that unlocks access. In React Native or Expo it looks like this:

```typescript
import Purchases from "react-native-purchases";

// One check for monthly, annual and lifetime: they all grant "pro".
export async function hasPro(): Promise<boolean> {
  const info = await Purchases.getCustomerInfo();
  return info.entitlements.active["pro"] !== undefined;
}

// Credit packs are not on an entitlement. List them from customer info,
// then let your server add the credits once per transaction.
export async function creditPurchases(): Promise<string[]> {
  const info = await Purchases.getCustomerInfo();
  return info.nonSubscriptionTransactions
    .filter((t) => t.productIdentifier.startsWith("credits_"))
    .map((t) => t.transactionIdentifier);
}
```

The Flutter code is the same idea: `customerInfo.entitlements.active["pro"]` and `customerInfo.nonSubscriptionTransactions`.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases that serves both stores and the web. New apps install the RevenueDot SDK. Its code says `import RevenueCat` (or `react-native-purchases`, or `purchases_flutter`) because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account. Here is how each type works, as the docs and the code describe it:

- **Every store type has a product type.** A product is `subscription`, `non_consumable`, `consumable`, `non_renewing_subscription` or `one_time` ([Products and entitlements](../docs/concepts/products-and-entitlements.md)). **Import products** copies your App Store and Google Play products with their type, duration and name, and marks Google prepaid plans ([Import products](../docs/guides/import-products.md)).
- **Consumables never unlock an entitlement,** even if you attach one by mistake. This differs from RevenueCat's rule quoted above. The Android SDK consumes them when the server says so, so customers can buy them again.
- **A lifetime purchase wins.** When a customer owns both a lifetime product and a subscription on the same entitlement, the lifetime product grants access, and it ends only if it is refunded. Prepaid Google Play plans are subscriptions with an end date and never renew.
- **Track non-renewing passes yourself.** RevenueDot saves an Apple non-renewing subscription as a one-time purchase with no end date. If you attach it to an entitlement, that entitlement stays active. Keep the pass's end date on your server, or sell a prepaid plan on Google Play and an auto-renewable subscription on iOS instead.
- **Google's three-day rule is handled.** RevenueDot acknowledges Google Play purchases and checks voided purchases once a day ([Google Play setup](../docs/guides/google-play.md)). Each one-time sale sends a `NON_RENEWING_PURCHASE` [webhook](../docs/guides/webhooks.md).

Be clear about what is proven. Real sandbox purchases have run end to end against RevenueDot on a physical iPhone (App Store, 2026-10-02) and a physical Android phone (Google Play license tester, 2026-12-07). Test each of your own products in its store's sandbox before launch ([sandbox testing](../docs/guides/sandbox-testing.md)).

To plan prices for a mix of subscriptions and one-time products, use the [subscription revenue calculator](https://revenuedot.app/tools/subscription-revenue-calculator). RevenueDot Cloud Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month ([pricing](https://revenuedot.app/pricing)). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month.

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup).

**Switching from RevenueCat? Keep your SDK and change one line.** Point the SDK's proxy URL at `https://api.revenuedot.app` and your products, entitlements and offerings keep working ([Connect your app](../docs/getting-started/connect-your-app.md)). Check any consumable you attached to an entitlement first, because RevenueDot will not count it. RevenueCat is free up to $2,500 in monthly tracked revenue, then 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)), and it has more years in production. The [RevenueCat comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) and the [fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator) show the rest.

## FAQ

### What is the difference between consumable and non-consumable in-app purchases?

A consumable is used up and can be bought again, like coins or credits. A non-consumable is bought once and kept for good, like "remove ads" ([Apple](https://developer.apple.com/help/app-store-connect/reference/in-app-purchase-types), [Google](https://developer.android.com/google/play/billing/one-time-products)). Only non-consumables restore on a new device.

### Should a lifetime plan be a non-consumable or a non-renewing subscription?

A non-consumable. A non-renewing subscription is for "a service with a limited duration" ([Apple](https://developer.apple.com/help/app-store-connect/reference/in-app-purchase-types)), and Apple leaves restoring it to your app. A non-consumable restores on its own and can be shared with family.

### Can I change an in-app purchase's type after I create it?

Not on the App Store. Create a new product with a new ID and the right type, add it to your paywall, and keep the old product so existing buyers keep their access. On Google Play, a one-time product is consumable or not depending on whether your code consumes it.

### Does Google Play have non-renewing subscriptions?

Not by that name. Google's prepaid base plans "do not automatically renew upon expiration", and customers extend them with a top-up ([Google](https://developer.android.com/google/play/billing/subscriptions)).

### Do consumables restore on a new phone?

No. StoreKit drops a finished consumable from `Transaction.currentEntitlements` ([Apple](https://developer.apple.com/documentation/storekit/transaction/currententitlements)), and Google Play forgets it once consumed. Keep credit balances on your server against the customer's account.

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
