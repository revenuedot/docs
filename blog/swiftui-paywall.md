---
title: "How to build a paywall in SwiftUI that passes App Review"
description: "Build a SwiftUI paywall three ways: Apple's SubscriptionStoreView, a custom view with store prices and trial terms, or a remote PaywallView, and what App Review checks."
date: 2026-12-21
author: RevenueDot team
image: /blog/assets/swiftui-paywall/cover.svg
---

# How to build a paywall in SwiftUI that passes App Review

To build a paywall in SwiftUI, load your subscriptions from the App Store, show each plan with its full billed price and length, explain any free trial in a sentence, and add a restore button and links to your Terms of Use and Privacy Policy. You can let Apple draw the screen with `SubscriptionStoreView`, write your own SwiftUI view, or show a remote paywall that you change without an app release. All three pass App Review when the required text is on the screen, and they differ in control, iOS version and how easily you can test new designs.

This post is for iOS developers adding subscriptions to a SwiftUI app, including teams that build with AI coding tools and want to know which approach to ask for. It covers what Apple requires, the three ways to build the screen with working code, how to choose, and how to test. Every fact about Apple and other vendors links its source and was checked on December 21, 2026. If your app also ships on Android from Flutter or React Native, read our [Flutter paywall](flutter-paywall.md) or [React Native and Expo paywall](react-native-expo-paywall.md) guides instead.

![Three ways to build a SwiftUI paywall: Apple's SubscriptionStoreView, a custom view and a remote paywall, with what each must show](assets/swiftui-paywall/cover.svg)

## The short answer

- **Show what Apple asks for.** The sign-up screen needs the subscription's name, length and what it includes, the full renewal price in local currency, and a way to restore purchases ([Apple](https://developer.apple.com/app-store/subscriptions/)).
- **Make the billed amount the biggest price.** A yearly plan shows its yearly total first, and any per-month figure sits below it in a smaller size (same source).
- **Say how the trial ends.** State how long the free trial lasts and the price billed when it is over (same source).
- **`SubscriptionStoreView` is the fastest start.** Apple's view needs iOS 17 and draws the plans, prices and purchase button for you ([Apple](https://developer.apple.com/documentation/storekit/subscriptionstoreview)).
- **A custom view gives full control.** Read prices from the product, never type them, and check trial eligibility before you promise a trial.
- **A remote paywall changes without a release.** `PaywallView` from the `RevenueCatUI` module draws a paywall that you design on a server, so you can test designs against each other.

## What App Review checks on a paywall

Most paywall rejections come from missing text, not from code. Apple's subscriptions page says the sign-up screen must include three things ([Apple](https://developer.apple.com/app-store/subscriptions/)):

1. The subscription's name and duration, and the content or services it provides.
2. The full renewal price, shown clearly and localized.
3. A way for current subscribers to sign in or restore purchases.

The same page says your app and App Store metadata must link to your Terms of Use and Privacy Policy. Putting both links on the paywall is the simplest way to meet that rule where reviewers look.

Apple adds two layout rules. In the purchase flow, "the amount that will be billed must be the most prominent pricing element", so a per-week breakdown of a yearly plan must be smaller than the yearly price. For a free trial, you must "clearly indicate how long the free trial lasts and the price billed once the free trial is over" (same source). Guideline 3.1.2(c) asks you to "clearly describe what the user will get for the price" before you ask anyone to subscribe ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#subscriptions)).

Our post on [submitting your first in-app purchase for App Review](submit-first-in-app-purchase-for-review.md) has the full checklist, and [Apple's free-trial toggle rejection](apple-free-trial-toggle-rejection.md) explains why a switch that turns the trial on and off gets rejected.

## Option 1: Apple's SubscriptionStoreView

`SubscriptionStoreView` is a StoreKit view that "merchandises a collection of auto-renewable subscription options that belong to the same subscription group" ([Apple](https://developer.apple.com/documentation/storekit/subscriptionstoreview)). You pass a subscription group id or a list of product ids, and Apple draws each plan with its localized price, the trial terms and the purchase button. It is available from iOS 17.

```swift
import StoreKit
import SwiftUI

struct ProPaywall: View {
    var body: some View {
        SubscriptionStoreView(groupID: "21482456") {
            // Your marketing header above the plans
            VStack(spacing: 8) {
                Text("Go Pro").font(.largeTitle.bold())
                Text("Unlimited projects, sync across devices and every export format.")
                    .multilineTextAlignment(.center)
            }
            .padding()
        }
        .subscriptionStoreControlStyle(.picker)
        .storeButton(.visible, for: .restorePurchases)
        .subscriptionStorePolicyDestination(url: URL(string: "https://example.com/terms")!, for: .termsOfService)
        .subscriptionStorePolicyDestination(url: URL(string: "https://example.com/privacy")!, for: .privacyPolicy)
    }
}
```

Each modifier maps to an App Review item. `storeButton(_:for:)` sets the visibility of the view's extra buttons, such as restore ([Apple](https://developer.apple.com/documentation/swiftui/view/storebutton%28_:for:%29)). `subscriptionStorePolicyDestination(url:for:)` sets where the Terms and Privacy buttons go ([Apple](https://developer.apple.com/documentation/swiftui/view/subscriptionstorepolicydestination%28url:for:%29)). `subscriptionStoreControlStyle(_:)` picks how the plans are laid out ([Apple](https://developer.apple.com/documentation/swiftui/view/subscriptionstorecontrolstyle%28_:%29)).

The view handles the purchase, but your app still has to decide who gets access. On the device, SwiftUI's `subscriptionStatusTask(for:)` gives you the status of a subscription group as it changes ([Apple](https://developer.apple.com/documentation/swiftui/view/subscriptionstatustask%28for:priority:action:%29)). Our post on [checking subscription status in StoreKit 2](storekit-2-check-subscription-status.md) shows that code. A server still needs to hear about the purchase if you want access on other devices, webhooks or charts.

**Using it with the RevenueDot SDK.** If the rest of your app uses the RevenueDot SDK, tell the SDK that your app completes purchases, then record each purchase the view makes. The setting comes from RevenueCat's guide to using your own purchase code ([RevenueCat](https://www.revenuecat.com/docs/migrating-to-revenuecat/sdk-or-not/finishing-transactions)), and `recordPurchase` is a public method of the SDK ([purchases-ios source](https://github.com/RevenueCat/purchases-ios/blob/main/Sources/Purchasing/Purchases/Purchases.swift)). SwiftUI's `onInAppPurchaseCompletion` runs your code when a StoreKit view's purchase finishes ([Apple](https://developer.apple.com/documentation/swiftui/view/oninapppurchasecompletion%28perform:%29)).

```swift
// At launch: your app finishes StoreKit 2 transactions
Purchases.configure(
    with: .init(withAPIKey: "appl_...")
        .with(purchasesAreCompletedBy: .myApp, storeKitVersion: .storeKit2)
)

// On the paywall: send each purchase to RevenueDot, then finish it
ProPaywall()
    .onInAppPurchaseCompletion { _, result in
        guard case .success(let purchaseResult) = result else { return }
        _ = try? await Purchases.shared.recordPurchase(purchaseResult)
        if case .success(.verified(let transaction)) = purchaseResult {
            await transaction.finish()
        }
    }
```

Record first and finish second. If the server is unreachable, an unfinished transaction comes back at the next launch, as our post on [what happens when your backend is down](in-app-purchases-when-backend-is-down.md) explains.

## Option 2: a custom SwiftUI view

A custom view is the right choice when your design is fixed, when the paywall is the last page of an onboarding flow, or when you support iOS 16 and earlier. The view below reads the current offering from the RevenueDot SDK, shows one row per plan with the billed price first, writes the trial as a full sentence, and includes restore and both links.

```swift
import RevenueCat   // the RevenueDot SDK keeps this module name
import SwiftUI

struct CustomPaywall: View {
    @State private var packages: [Package] = []
    @State private var selected: Package?
    @State private var trialEligible: [String: Bool] = [:]
    @State private var busy = false
    var onUnlock: () -> Void

    var body: some View {
        VStack(spacing: 16) {
            Text("Go Pro").font(.largeTitle.bold())
            Text("Unlimited projects, sync across devices and every export format.")

            ForEach(packages, id: \.identifier) { pkg in
                Button { selected = pkg } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(pkg.storeProduct.localizedTitle).font(.headline)
                        // The billed amount is the most prominent price
                        Text("\(pkg.storeProduct.localizedPriceString) per \(periodName(pkg))")
                            .font(.title3.bold())
                        if let perMonth = pkg.storeProduct.localizedPricePerMonth, pkg.packageType == .annual {
                            Text("Works out to \(perMonth) a month").font(.footnote)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding()
                    .overlay(RoundedRectangle(cornerRadius: 12)
                        .stroke(selected?.identifier == pkg.identifier ? Color.accentColor : .secondary))
                }
                .buttonStyle(.plain)
            }

            if let pkg = selected { Text(termsSentence(pkg)).font(.footnote) }

            Button(busy ? "Please wait" : "Continue") { Task { await buy() } }
                .buttonStyle(.borderedProminent)
                .disabled(selected == nil || busy)

            HStack {
                Button("Restore purchases") { Task { await restore() } }
                Link("Terms of Use", destination: URL(string: "https://example.com/terms")!)
                Link("Privacy Policy", destination: URL(string: "https://example.com/privacy")!)
            }
            .font(.footnote)
        }
        .padding()
        .task { await load() }
    }

    func load() async {
        guard let offering = try? await Purchases.shared.offerings().current else { return }
        packages = offering.availablePackages
        selected = offering.annual ?? packages.first
        let ids = packages.map { $0.storeProduct.productIdentifier }
        let result = await Purchases.shared.checkTrialOrIntroDiscountEligibility(productIdentifiers: ids)
        trialEligible = result.mapValues { $0.status == .eligible }
    }

    func termsSentence(_ pkg: Package) -> String {
        let p = pkg.storeProduct
        if let intro = p.introductoryDiscount, intro.paymentMode == .freeTrial,
           trialEligible[p.productIdentifier] == true {
            return "Free for \(intro.subscriptionPeriod.value) \(unitName(intro.subscriptionPeriod.unit))s, then \(p.localizedPriceString) per \(periodName(pkg)). Cancel any time in Settings."
        }
        return "\(p.localizedPriceString) per \(periodName(pkg)), renews until you cancel in Settings."
    }

    func periodName(_ pkg: Package) -> String {
        guard let period = pkg.storeProduct.subscriptionPeriod else { return "purchase" }
        return period.value == 1 ? unitName(period.unit) : "\(period.value) \(unitName(period.unit))s"
    }

    func unitName(_ unit: SubscriptionPeriod.Unit) -> String {
        switch unit { case .day: "day"; case .week: "week"; case .month: "month"; case .year: "year"; @unknown default: "period" }
    }

    func buy() async {
        guard let pkg = selected else { return }
        busy = true; defer { busy = false }
        if let result = try? await Purchases.shared.purchase(package: pkg),
           !result.userCancelled, result.customerInfo.entitlements["pro"]?.isActive == true {
            onUnlock()
        }
    }

    func restore() async {
        if let info = try? await Purchases.shared.restorePurchases(), info.entitlements["pro"]?.isActive == true {
            onUnlock()
        }
    }
}
```

Three parts of this view do most of the App Review work. The price comes from `localizedPriceString`, so a customer in Japan sees yen without any code from you. The per-month figure appears only under the yearly plan and in a smaller font. The trial sentence appears only when the customer is eligible, because Apple allows one introductory offer per subscription group, as our post on [free trial eligibility](free-trial-eligibility-ios-android.md) explains. StoreKit 2 has the same check as `isEligibleForIntroOffer` if you call Apple directly ([Apple](https://developer.apple.com/documentation/storekit/product/subscriptioninfo/iseligibleforintrooffer)).

## Option 3: a remote paywall with PaywallView

A remote paywall is designed in a dashboard and sent to the app as data, and the app draws it with native SwiftUI views. You can change the headline, the plan order or the whole layout without a new release, and you can show two designs to different customers to see which earns more. That matters because the paywall is the screen you will change most after launch.

The `RevenueCatUI` module draws these paywalls. RevenueCat's docs show two ways to present one: a `presentPaywallIfNeeded(requiredEntitlementIdentifier:)` modifier that opens the paywall only for customers without the entitlement, and a `PaywallView` you place in a sheet or inside your own screen ([RevenueCat](https://www.revenuecat.com/docs/tools/paywalls/displaying-paywalls)).

```swift
import RevenueCat
import RevenueCatUI
import SwiftUI

struct HomeView: View {
    @State private var showPaywall = false

    var body: some View {
        ProjectList()
            // Opens the paywall at launch only for customers without Pro
            .presentPaywallIfNeeded(
                requiredEntitlementIdentifier: "pro",
                purchaseCompleted: { info in print("Purchased:", info.entitlements.active.keys) },
                restoreCompleted: { info in print("Restored:", info.entitlements.active.keys) }
            )
            // Or open it yourself from an "Upgrade" button
            .toolbar { Button("Upgrade") { showPaywall = true } }
            .sheet(isPresented: $showPaywall) { PaywallView() }
    }
}
```

The App Review rules still apply. The design must include the billed price, the trial sentence, restore, and the Terms and Privacy links. A good editor asks for the links and adds a restore button, but check the final screen on a phone before you submit.

## Which option to choose

| | SubscriptionStoreView | Custom view | Remote paywall |
|---|---|---|---|
| Minimum iOS | 17 | Any version your app supports | Any version the SDK supports |
| Change without an app release | No | No | Yes |
| A/B test designs | No | Only with your own flags | Yes, from the dashboard |
| Layout control | Header and control style | Full | Within the editor's components |
| Prices and trial text | Drawn by Apple | You write them | The template fills them in |
| Works on Android too | No | No | Yes, from the same design |

A common path is to start with `SubscriptionStoreView` to ship fast, move to a custom view when the design needs to match the app, and move to a remote paywall when you want to run tests. Our [paywall A/B testing guide](paywall-ab-testing-guide.md) explains what to test first, and [paywall best practices for 2026](paywall-best-practices-2026.md) collects the layouts that measured best.

## Test the paywall before you submit

1. **StoreKit configuration file.** Add one in Xcode to see prices, trials and purchases in the simulator before App Store Connect is ready.
2. **Sandbox account.** On a device, open **Settings, Developer** and sign in under Sandbox Apple Account, buy each plan, and check that your trial sentence matches Apple's sheet.
3. **Other storefronts.** Change the sandbox account's country and check that long prices fit.
4. **Restore on a second device.** Buy on one device and restore on another with the same account.
5. **Dynamic Type and dark mode.** The restore button and links must stay visible at the largest text size.

Our guide to [testing in-app purchases](sandbox-testing-in-app-purchases.md) covers StoreKit files, sandbox and TestFlight step by step.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. All three options above work with it:

- **SubscriptionStoreView.** Record each purchase with `recordPurchase`, as shown in option 1, and RevenueDot verifies it with Apple, grants the entitlement and sends your webhooks.
- **Custom views.** The code in option 2 runs as written with the [RevenueDot SDK for iOS](../docs/sdks/ios.md): add the Swift package `https://github.com/revenuedot/purchases-ios` at exact version `5.91.0-revenuedot`.
- **Remote paywalls.** The [paywalls guide](../docs/guides/paywalls.md) describes eleven templates, a visual editor and translations. Add the `RevenueCatUI` product from the same package and publish a paywall to an offering. [Experiments](../docs/guides/experiments.md) compare two to four offerings, each with its own paywall.

To be clear about where this stands: RevenueDot paywalls have been rendered by the UI SDK on the iOS simulator, and a real App Store sandbox purchase has run end to end against RevenueDot Cloud on a physical iPhone. New apps install the RevenueDot SDK, whose code says `import RevenueCat` because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account. Our [SwiftUI subscriptions tutorial](swiftui-subscriptions-tutorial.md) sets up App Store Connect, the products and the SDK.

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships the RevenueCat SDK sets `Purchases.proxyURL` to RevenueDot's address before `configure` and keeps its code, offerings and customers. RevenueCat paywalls are not imported, so you rebuild them in the editor. See the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) and the [fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator).

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month. See [pricing](https://revenuedot.app/pricing).

## FAQ

### What must a SwiftUI subscription paywall show to pass App Review?

The subscription's name, length and what it includes, the full renewal price in local currency as the most prominent price, the trial length and the price after it, a restore button, and links to your Terms of Use and Privacy Policy ([Apple](https://developer.apple.com/app-store/subscriptions/)).

### Does SubscriptionStoreView pass App Review on its own?

It draws the plans, prices and trial terms for you, but you still add the restore button with `storeButton(.visible, for: .restorePurchases)`, the policy links with `subscriptionStorePolicyDestination`, and a header that says what the subscription includes.

### Can I use SubscriptionStoreView on iOS 16?

No. `SubscriptionStoreView` and its modifiers need iOS 17 or later ([Apple](https://developer.apple.com/documentation/storekit/subscriptionstoreview)). For older versions, build a custom view or use a remote paywall.

### How do I show the monthly price of a yearly plan in SwiftUI?

Show the yearly price first and larger, then the monthly figure below it in a smaller font. The RevenueDot SDK's `localizedPricePerMonth` gives the monthly figure in local currency. Apple requires the billed amount to be the most prominent price.

### Can I change my SwiftUI paywall without an app update?

Only with a remote paywall. `SubscriptionStoreView` and custom views are compiled into the app. A paywall drawn by `PaywallView` comes from the server, so you can change it and run experiments without a release.

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
