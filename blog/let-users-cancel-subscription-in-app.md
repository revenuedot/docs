---
title: "Let users cancel subscriptions in your app"
description: "Add a Manage subscription button on iOS and Android: Apple's in-app sheet, Google Play's deep link and server cancel, Flutter and React Native code, and what to do after the customer cancels."
date: 2026-12-07
author: RevenueDot team
image: /blog/assets/let-users-cancel-subscription-in-app/cover.svg
---

# Let users cancel subscriptions in your app

To let users cancel a subscription from your app, add a **Manage subscription** button that opens the store's own screen. On iOS 15 and later, `AppStore.showManageSubscriptions(in:)` shows Apple's manage sheet inside your app. On Android, open `https://play.google.com/store/account/subscriptions?sku=<productId>&package=<package>`. Google Play also lets your server cancel a subscription for the user. In both stores the customer keeps access until the paid period ends.

This post is for teams that sell subscriptions on both stores, often from one Flutter, React Native or Expo codebase, and want a settings screen that passes review and keeps support email low. It covers what each store requires, the code for each platform, what happens after a cancellation and how to win the customer back. Every fact about Apple, Google and RevenueCat links its source and was checked on December 7, 2026.

![Three boxes: on the App Store open Apple's sheet, on Google Play open the Play Store page or cancel from your server, and in your app refresh access after the sheet closes](assets/let-users-cancel-subscription-in-app/cover.svg)

## The short answer

- **Apple:** call `AppStore.showManageSubscriptions(in:)`, or the SwiftUI modifier `manageSubscriptionsSheet(isPresented:)`. The sheet is the same one people see in Settings and lets them "view, upgrade, downgrade, or cancel" ([Apple](https://developer.apple.com/documentation/storekit/appstore/showmanagesubscriptions%28in:%29)).
- **Apple has no cancel API.** Your server cannot turn off a customer's auto-renew. Only the customer can, in Apple's sheet or in Settings ([Apple Support](https://support.apple.com/en-us/118428)).
- **Google Play:** link to the subscription's own page with its `sku` and `package`. From there the customer can cancel, pause, resubscribe or change the payment method ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)).
- **Google allows a cancel from your app or website.** Your server calls the Play Developer API's `cancel`, which stops renewal and keeps access to the end of the period (same source).
- **Google Play requires a way to cancel.** Its policy asks apps to say clearly how to manage or cancel, and to offer an easy online way to cancel ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).
- **After the sheet closes, refresh access.** A cancellation does not end access today, so the screen should show the end date, not lock the app.

## What each store requires

The two stores phrase their rules differently, and the difference matters for how you design the screen.

**Google Play** is explicit. Its subscriptions policy says an app that sells subscriptions must clearly disclose how a user can manage or cancel, and must give "access to an easy-to-use, online method to cancel the subscription". A link to the Play Store's subscription center in your account settings meets that rule, and so does your own cancel flow ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)). Google's billing guide adds that "your app should include a link on a settings or preferences screen that allows users to manage their subscriptions" ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)).

**Apple** does not have a single guideline that says "add a cancel button". Its StoreKit documentation says "consider adding a manage subscriptions option to your app" and gives you the sheet to do it ([Apple](https://developer.apple.com/documentation/storekit/appstore/showmanagesubscriptions%28in:%29)). In practice, a settings screen with a Manage subscription row is what reviewers and customers expect, and it is cheaper than the support email and the refund request that a hidden cancel path produces.

So the safe design is the same on both stores: one row in settings, labeled **Manage subscription**, shown to anyone with an active or recently ended subscription.

## iOS: show Apple's manage sheet

Apple's sheet keeps the customer inside your app. It lists their active subscription for your app and lets them change plans or cancel. It is available from iOS 15 ([Apple](https://developer.apple.com/documentation/storekit/appstore/showmanagesubscriptions%28in:%29)).

```swift
// SwiftUI: a Manage subscription row that opens Apple's sheet.
import StoreKit
import SwiftUI

struct SubscriptionRow: View {
    @State private var showManage = false

    var body: some View {
        Button("Manage subscription") { showManage = true }
            .manageSubscriptionsSheet(isPresented: $showManage)
            .onChange(of: showManage) { _, isShowing in
                // The sheet closed. Read the current state again.
                if !isShowing { Task { await refreshAccess() } }
            }
    }
}
```

In UIKit, call `try await AppStore.showManageSubscriptions(in: windowScene)`. From iOS 17 you can pass a `subscriptionGroupID` to show only one subscription group, which helps when an app sells more than one ([Apple](https://developer.apple.com/documentation/storekit/appstore/showmanagesubscriptions%28in:subscriptiongroupid:%29)).

**Older iOS versions.** On iOS 14 and earlier, an App Store Commerce engineer at Apple points to the link `https://apps.apple.com/account/subscriptions`, which leaves your app and opens the App Store's subscription page ([Apple Developer Forums](https://developer.apple.com/forums/thread/687621)).

**Test it** in the sandbox or with a StoreKit configuration file in Xcode, as Apple's page suggests. Our post on [sandbox testing](sandbox-testing-in-app-purchases.md) covers both.

## Android: deep link to Google Play

Google gives two links. The first opens the list of all the customer's Play subscriptions. The second, which Google recommends, opens the page for one subscription ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)):

```text
https://play.google.com/store/account/subscriptions
https://play.google.com/store/account/subscriptions?sku=your-sub-product-id&package=your-app-package
```

The `sku` is the subscription's product ID, not a base plan ID. You can read it from your backend or from `BillingClient.queryPurchasesAsync()`. Only link to a specific subscription that has not expired; for an expired one, the general link is the safer choice.

```kotlin
// Kotlin: open the Play Store page for one subscription.
fun openManageSubscription(context: Context, productId: String) {
    val uri = Uri.parse(
        "https://play.google.com/store/account/subscriptions" +
            "?sku=$productId&package=${context.packageName}"
    )
    context.startActivity(Intent(Intent.ACTION_VIEW, uri))
}
```

## Android: cancel from your server

Google Play is the only one of the two stores that lets you cancel for the user. The Play Developer API has two calls, and they do different things ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)):

| Call | Stops renewal | Ends access now |
|---|---|---|
| `purchases.subscriptionsv2.cancel` | Yes | No |
| `purchases.subscriptionsv2.revoke` | Yes | Yes |

Use **cancel** for a "Cancel my plan" button in your own UI or on your website. The customer keeps what they paid for until the period ends. Use **revoke** only for support cases, such as a customer who could not use the product because of a bug and wants their money back. Both calls accept an `etag` from your last `subscriptionsv2.get`, so two requests cannot change the same subscription at once.

If you build your own cancel button, still show the Play Store link next to it. Some customers want to see Google's page, and it is where they change their payment method.

## Flutter and React Native

Cross-platform apps need one button that does the right thing on each store.

**React Native and Expo.** The purchases SDK has `Purchases.showManageSubscriptions()`, which presents Apple's sheet on iOS. On Android, open the Play link yourself:

```ts
// React Native: one Manage subscription handler for both stores.
import { Linking, Platform } from "react-native";
import Purchases from "react-native-purchases";

export async function manageSubscription(productId: string, packageName: string) {
  if (Platform.OS === "ios") {
    await Purchases.showManageSubscriptions(); // Apple's sheet
  } else {
    await Linking.openURL(
      `https://play.google.com/store/account/subscriptions?sku=${productId}&package=${packageName}`
    );
  }
}
```

The method is declared in the `react-native-purchases` 12.1.0 typings as "Presents the App Store sheet for managing subscriptions". Expo apps need a development build to call it, because Expo Go cannot load the native module. Our [React Native and Expo tutorial](react-native-expo-subscriptions-tutorial.md) shows the setup.

**Flutter.** `purchases_flutter` 12.1.0 has no `showManageSubscriptions` method. Two options work:

1. **The Customer Center.** `RevenueCatUI.presentCustomerCenter()` from `purchases_ui_flutter` opens a ready-made subscription screen with a Manage path that opens the store's own page. It also has hooks such as `onShowingManageSubscriptions` and `onFeedbackSurveyCompleted`.
2. **A link.** With `url_launcher`, open the Play link on Android and `https://apps.apple.com/account/subscriptions` on iOS. The iOS link leaves your app, so the Customer Center is the nicer path there.

```dart
// Flutter: open the store's subscription page with url_launcher.
import 'dart:io' show Platform;
import 'package:url_launcher/url_launcher.dart';

Future<void> manageSubscription(String productId, String packageName) async {
  final url = Platform.isIOS
      ? Uri.parse('https://apps.apple.com/account/subscriptions')
      : Uri.parse('https://play.google.com/store/account/subscriptions'
          '?sku=$productId&package=$packageName');
  await launchUrl(url, mode: LaunchMode.externalApplication);
}
```

**What about `managementURL`?** RevenueCat's SDKs expose `customerInfo.managementURL`, which RevenueCat fills with the store page of the customer's active subscription ([RevenueCat](https://www.revenuecat.com/docs/subscription-guidance/managing-subscriptions)). Many tutorials open it directly. Do not depend on it if you might change backends: on RevenueDot it is null except while a customer has an open failed-payment case (see [payment recovery](../docs/guides/payment-recovery.md)). Building the store link yourself, as above, works on any backend.

## What happens after the customer cancels

A cancellation turns off auto-renew. It does not refund the current period or end access early.

- **Google Play:** the customer "will continue to receive their subscription content for the remainder of the current billing period, regardless of the cancellation date", except where local law allows an immediate cancel with a prorated refund ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).
- **Apple:** the subscription stays active until its expiration date, and Apple's support page tells customers to cancel at least 24 hours before a free trial ends to avoid the charge ([Apple Support](https://support.apple.com/en-us/118428)).

So your app should keep the entitlement active and change the screen's words. Show "Your plan ends on March 4" instead of "Renews on March 4", and offer a **Resubscribe** button. On Google Play, a customer who cancels but has not expired can also restore the same subscription from the Play Store, and Google says supporting that restore is "required for all developers" ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)).

On your server, the store's notifications tell you when auto-renew turns off. Apple sends `DID_CHANGE_RENEWAL_STATUS` with the subtype `AUTO_RENEW_DISABLED`, and Google sends `SUBSCRIPTION_CANCELED`. Our post on [App Store Server Notifications](app-store-server-notifications-v2.md) lists every type, and [syncing subscription status to your backend](sync-subscription-status-to-your-backend.md) shows how to store the result.

## How to keep some of the customers who cancel

You cannot block a cancellation, and you should not try. You can ask why, and you can make a fair offer.

1. **Ask one question.** A short survey before the store sheet opens tells you whether price, missing features or low use drives churn.
2. **Use the stores' own retention tools.** Google Play can show a retention offer when a subscriber tries to cancel in the Play Store, and continue the subscription at a discount if they accept ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)). Apple has promotional offers for existing subscribers and [win-back offers](apple-win-back-offers.md) for lapsed ones.
3. **Win back later.** A cancelled customer who has not expired yet is your best audience for a discount. Our post on [reducing subscription churn](reduce-subscription-churn.md) covers timing and messages.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. It records each cancellation from Apple's and Google's notifications and sends a `CANCELLATION` webhook in RevenueCat's format, so your backend can change the screen's words and plan a win-back ([webhook events](../docs/webhooks/webhook-cancellation.md)).

Three parts of RevenueDot help with the Manage subscription screen:

- **The Customer Center.** The SDK's built-in subscription screen (`CustomerCenterView` on iOS, `CustomerCenter` on Android) loads its configuration from RevenueDot. In **Lifecycle > Customer Center** you choose its paths, including **Manage**, which opens the store's own page, and turn on a feedback survey that asks why people cancel ([Customer Center guide](../docs/guides/customer-center.md)). Each answer can show its own retention offer ([retention guide](../docs/guides/retention.md)).
- **A Google Play cancel endpoint.** `POST /v2/projects/{project_id}/subscriptions/{subscription_id}/actions/cancel` turns off auto-renew for a Google Play subscription and keeps access to the end of the period; other stores answer 422 ([REST API v2](../api/rest-v2.md#cancel-a-subscription-google-play)). It is tested against a copy of Google's API and has not yet run against a live Play subscription.
- **Win-back campaigns** for customers whose plan has lapsed ([win-back campaigns](../docs/guides/win-back-campaigns.md)).

New apps install the [RevenueDot SDK](../docs/sdks/README.md). Its code says `import RevenueCat` because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account. On RevenueDot Cloud, Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month ([pricing](https://revenuedot.app/pricing)).

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships the RevenueCat SDK points its proxy URL at RevenueDot and keeps its code, offerings and customers. If your app opens `managementURL`, replace it with the store links above first. See [migrating without data loss](migrating-from-revenuecat-without-data-loss.md) and the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat). RevenueCat has years of production use behind its Customer Center, and that maturity is worth weighing.

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month.

## FAQ

### Can I cancel a user's App Store subscription from my server?

No. Apple has no API that turns off auto-renew for a customer. Show Apple's manage sheet with `AppStore.showManageSubscriptions(in:)` and let the customer cancel there ([Apple](https://developer.apple.com/documentation/storekit/appstore/showmanagesubscriptions%28in:%29)).

### Can I cancel a user's Google Play subscription from my app?

Yes. Your server calls `purchases.subscriptionsv2.cancel`, which stops renewal and keeps access until the period ends. Google's billing guide says you can "provide an option for users to cancel in your app or on your website" ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)).

### Does Apple require a cancel button in the app?

Apple's guidelines do not name one. Its StoreKit documentation asks you to "consider adding a manage subscriptions option to your app" and provides the sheet for it ([Apple](https://developer.apple.com/documentation/storekit/appstore/showmanagesubscriptions%28in:%29)). Google Play's policy is stricter and requires a clear, easy way to cancel ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).

### What is the Google Play deep link to manage a subscription?

`https://play.google.com/store/account/subscriptions?sku=<productId>&package=<package>` for one subscription, or the same URL without the query for the list of all subscriptions ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)). The `sku` is the subscription's product ID.

### Does the user lose access as soon as they cancel?

No. On both stores, access continues until the end of the paid period. Google says the customer keeps the content "for the remainder of the current billing period, regardless of the cancellation date", except where local law requires an immediate cancel ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
