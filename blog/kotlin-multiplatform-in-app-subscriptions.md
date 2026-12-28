---
title: "How to add in-app subscriptions to a Kotlin Multiplatform app"
description: "Add subscriptions to a Kotlin Multiplatform or Compose Multiplatform app for iOS and Android: Gradle setup, platform keys, offerings, purchase, restore and a paywall."
date: 2026-12-28
author: RevenueDot team
image: /blog/assets/kotlin-multiplatform-in-app-subscriptions/cover.svg
---

# How to add in-app subscriptions to a Kotlin Multiplatform app

To add in-app subscriptions to a Kotlin Multiplatform app, add a purchases SDK such as `purchases-kmp` to `commonMain` in Gradle, configure it once with the iOS key on iOS and the Android key on Android, then load the current offering, buy a package and check the customer's entitlement, all from shared Kotlin code. Since version 3.0 the SDK compiles the native iOS code into the library, so the Xcode project needs no CocoaPods or Swift Package Manager step. A backend checks each App Store and Google Play purchase and tells the app what the customer owns.

This post is for developers who ship one Kotlin codebase to the App Store and Google Play, often with Compose Multiplatform for the UI, and want subscriptions on both stores. It covers the Gradle setup, the iOS build settings, platform keys with `expect` and `actual`, offerings, prices, purchase, entitlements, restore and a paywall in Compose, then compares the KMP options and lists common errors. Every fact about Apple, Google, JetBrains, RevenueCat and the other libraries links its source and was checked on December 28, 2026.

![Subscriptions in Kotlin Multiplatform: what the shared code does on iOS and Android, and three ways to sell from a KMP app](assets/kotlin-multiplatform-in-app-subscriptions/cover.svg)

## The short answer

- **Kotlin Multiplatform shares code, not stores.** JetBrains describes KMP as a way to share code across Android, iOS, desktop, web and server, and Compose Multiplatform as the way to share UI too ([Kotlin docs](https://kotlinlang.org/docs/multiplatform/kmp-overview.html)). Each store still has its own products and its own billing API.
- **`purchases-kmp` is one dependency in `commonMain`.** The setup puts `purchases-kmp-core` in `commonMain` and opts the iOS source sets in to `ExperimentalForeignApi` ([RevenueCat install guide](https://www.revenuecat.com/docs/getting-started/installation/kotlin-multiplatform)).
- **iOS needs no CocoaPods or Swift package.** Version 3.0.0 removed the `PurchasesHybridCommon` pod that older versions needed ([3.0.0 migration guide](https://github.com/RevenueCat/purchases-kmp/blob/main/migrations/3.0.0-MIGRATION.md)). The current README says the native iOS SDK is compiled into the library ([README](https://github.com/RevenueCat/purchases-kmp/blob/main/README.md)).
- **The purchase calls are suspend functions.** `awaitOfferings`, `awaitPurchase`, `awaitCustomerInfo` and `awaitRestore` live in `com.revenuecat.purchases.kmp.ktx` ([source](https://github.com/RevenueCat/purchases-kmp/blob/3.10.1/core/src/commonMain/kotlin/com/revenuecat/purchases/kmp/ktx/Coroutines.kt)).
- **A ready-made paywall is one composable.** `purchases-kmp-ui` adds `Paywall(options)` for Compose Multiplatform on Android and iOS ([RevenueCat paywall docs](https://www.revenuecat.com/docs/tools/paywalls/displaying-paywalls)).
- **You can also write it yourself.** An `expect` declaration in common code with `actual` code over StoreKit 2 and Google Play Billing works, but you then own server checks, renewals and refunds.

## Step 1: Create the subscription in each store

Create the same plan in App Store Connect and in Google Play Console. Apple's [help page](https://developer.apple.com/help/app-store-connect/manage-subscriptions/offer-auto-renewable-subscriptions) covers the subscription group, product ID, duration and price. Google's [help page](https://support.google.com/googleplay/android-developer/answer/140504) covers the subscription, its base plan and its prices. A Google Play product ID in RevenueDot is `subscriptionId:basePlanId`, for example `pro:monthly`.

These steps are the same for every framework, so we will not repeat them here. Our [SwiftUI tutorial](swiftui-subscriptions-tutorial.md) walks through App Store Connect, our [Android tutorial](android-google-play-billing-subscriptions.md) walks through Play Console, and [Google Play base plans and offers](google-play-base-plans-and-offers.md) explains how base plans work. Before your first release, read [how to submit your first in-app purchase for review](submit-first-in-app-purchase-for-review.md), which explains why the first subscription goes to App Review with an app version.

## Step 2: Connect both stores and build the catalog

In RevenueDot, add an App Store app and a Google Play app. The App Store app needs the bundle ID, an In-App Purchase key and the Version 2 notification URL ([App Store guide](../docs/guides/app-store.md)). The Google Play app needs the package name, a service account key and a Pub/Sub subscription for notifications ([Google Play guide](../docs/guides/google-play.md)).

Then build the catalog. Add `pro_monthly` to the App Store app and `pro:monthly` to the Google Play app, create a `pro` entitlement with both products attached, and create a `default` offering with a monthly package that holds both products. One offering then serves both platforms ([offerings and packages](../docs/concepts/offerings-and-packages.md)).

## Step 3: Add the SDK to commonMain in Gradle

Add the RevenueDot SDK for Kotlin Multiplatform from Maven Central to your shared module. Version 3.10.1 is published under `app.revenuedot.purchases` ([Maven Central](https://central.sonatype.com/artifact/app.revenuedot.purchases/purchases-kmp-core)). Add `purchases-kmp-ui` only if you want the ready-made `Paywall` composable from Step 10.

```kotlin
// shared/build.gradle.kts (or composeApp/build.gradle.kts)
kotlin {
    sourceSets {
        commonMain.dependencies {
            implementation("app.revenuedot.purchases:purchases-kmp-core:3.10.1")
            implementation("app.revenuedot.purchases:purchases-kmp-ui:3.10.1") // only for Paywall()
        }
        // The SDK calls native iOS code through generated bindings.
        named { it.lowercase().startsWith("ios") }.configureEach {
            languageSettings {
                optIn("kotlinx.cinterop.ExperimentalForeignApi")
            }
        }
    }
}
```

The RevenueDot SDK is built from RevenueCat's open-source KMP SDK (MIT license), so your code imports `com.revenuecat.purchases.kmp.*` and calls `Purchases`. It sends every request to RevenueDot at `https://api.revenuedot.app` and needs no RevenueCat account ([fork README](https://github.com/revenuedot/purchases-kmp/blob/3.10.1-revenuedot/README.md), [Kotlin Multiplatform SDK guide](../docs/sdks/kotlin-multiplatform.md)). Its Android side is RevenueDot's Android SDK 10.22.1, and its iOS side compiles RevenueDot's iOS SDK 5.90.2.

Version 3.10.1 needs Kotlin 2.3.20 or later, Android 6.0 (API 23) and iOS 13.0 ([fork README](https://github.com/revenuedot/purchases-kmp/blob/3.10.1-revenuedot/README.md)). RevenueCat's current docs add that `purchases-kmp-ui` needs Android API 24 and iOS 15 ([install guide](https://www.revenuecat.com/docs/getting-started/installation/kotlin-multiplatform)).

On Android, set your Activity's `launchMode` to `standard` or `singleTop` in `AndroidManifest.xml`. RevenueCat's install guide explains that other modes can cancel a purchase when Google Play sends the customer to a banking app to confirm it (same source).

## Step 4: Set up the iOS side (there is nothing to link)

Many older tutorials tell you to add `PurchasesHybridCommon` to the Xcode project with CocoaPods or Swift Package Manager. That step is gone. The 3.0.0 migration guide tells apps to remove that pod or package, and says the release "makes integrating the SDK on iOS much easier" ([migration guide](https://github.com/RevenueCat/purchases-kmp/blob/main/migrations/3.0.0-MIGRATION.md)). In the source, the iOS module builds the iOS SDK from a Swift package inside the library ([kn-core build file](https://github.com/RevenueCat/purchases-kmp/blob/3.10.1/kn-core/build.gradle.kts)), and the RevenueDot fork points that source at RevenueDot's iOS SDK.

The one iOS setting you may need is a static framework. RevenueCat's install guide says some projects only compile when `isStatic` is `true` for the iOS targets ([install guide](https://www.revenuecat.com/docs/getting-started/installation/kotlin-multiplatform)):

```kotlin
kotlin {
    listOf(iosX64(), iosArm64(), iosSimulatorArm64()).forEach { target ->
        target.binaries.framework {
            baseName = "ComposeApp"
            isStatic = true
        }
    }
}
```

## Step 5: Configure the SDK in common code with platform keys

Each store app in RevenueDot has its own key: `appl_` for iOS and `goog_` for Android. Kotlin's `expect` and `actual` declarations fit this well. You declare a value in common code, and each platform source set supplies its own ([Kotlin docs](https://kotlinlang.org/docs/multiplatform/multiplatform-expect-actual.html)).

```kotlin
// commonMain
expect val revenueDotApiKey: String

// androidMain
actual val revenueDotApiKey: String = "goog_YourKey"

// iosMain
actual val revenueDotApiKey: String = "appl_YourKey"
```

Then configure once, in common code:

```kotlin
// commonMain
import com.revenuecat.purchases.kmp.Purchases
import com.revenuecat.purchases.kmp.PurchasesConfiguration

fun initPurchases() {
    if (Purchases.isConfigured) return
    Purchases.configure(PurchasesConfiguration(revenueDotApiKey))
}
```

Call `initPurchases()` from `Application.onCreate` on Android and from `MainViewController()` in `iosMain` before `ComposeUIViewController { App() }`. On RevenueDot Cloud there is nothing else to set. If your app has sign-in, pass your own user ID with `PurchasesConfiguration(revenueDotApiKey) { appUserId = userId }` or call `awaitLogIn` later, so purchases follow the customer to a new phone.

## Step 6: Fetch offerings and show the store's prices

Load the current offering and read each package's product. `price.formatted` is the price string in the customer's own currency, straight from the store, so never type prices into your UI.

```kotlin
import com.revenuecat.purchases.kmp.ktx.awaitOfferings
import com.revenuecat.purchases.kmp.models.Package
import com.revenuecat.purchases.kmp.models.PackageType

suspend fun loadPackages(): List<Package> =
    Purchases.sharedInstance.awaitOfferings().current?.availablePackages.orEmpty()

fun label(pkg: Package): String {
    val product = pkg.storeProduct
    // pricePerMonth is null for one-time products and may be an approximation
    val perMonth = product.pricePerMonth?.formatted
    return if (perMonth != null && pkg.packageType == PackageType.ANNUAL) {
        "${product.title}: ${product.price.formatted} a year ($perMonth a month)"
    } else {
        "${product.title}: ${product.price.formatted}"
    }
}
```

On Google Play, every base plan of one subscription shares the same title, so use the package type or your own text to name the plan ([`StoreProduct` source](https://github.com/RevenueCat/purchases-kmp/blob/3.10.1/models/src/commonMain/kotlin/com/revenuecat/purchases/kmp/models/StoreProduct.kt)). If the list comes back empty, see [why in-app products are not loading](in-app-products-not-loading.md).

## Step 7: Make the purchase

`awaitPurchase` opens Apple's or Google's purchase sheet and returns the updated customer info when the backend has recorded the purchase. It throws `PurchasesTransactionException` on failure, and its `userCancelled` property tells you whether the customer just closed the sheet.

```kotlin
import com.revenuecat.purchases.kmp.ktx.awaitPurchase
import com.revenuecat.purchases.kmp.models.PurchasesTransactionException

suspend fun buy(pkg: Package): Boolean {
    return try {
        val result = Purchases.sharedInstance.awaitPurchase(pkg)
        result.customerInfo.entitlements.active.containsKey("pro")
    } catch (e: PurchasesTransactionException) {
        if (!e.userCancelled) println("Purchase failed: ${e.message}")
        false
    }
}
```

The SDK finishes the transaction for you. On Google Play that matters, because Google refunds a purchase that is not acknowledged within three days ([Android docs](https://developer.android.com/google/play/billing/integrate)). RevenueDot acknowledges the purchase on the server after it checks it with Google.

## Step 8: Check the entitlement

Check the entitlement, not the product. That way a monthly plan, a yearly plan and a lifetime purchase all give the same features.

```kotlin
import com.revenuecat.purchases.kmp.ktx.awaitCustomerInfo

suspend fun isPro(): Boolean =
    Purchases.sharedInstance.awaitCustomerInfo().entitlements.active.containsKey("pro")
```

The SDK caches customer info, so you can call this often. To react when a renewal or refund changes access while the app is open, set `Purchases.sharedInstance.delegate` to an object that implements `PurchasesDelegate.onCustomerInfoUpdated` ([source](https://github.com/RevenueCat/purchases-kmp/blob/3.10.1/core/src/commonMain/kotlin/com/revenuecat/purchases/kmp/PurchasesDelegate.kt)).

## Step 9: Restore purchases

Apple expects a way for current subscribers to restore their purchases ([Apple](https://developer.apple.com/app-store/subscriptions/)). One call covers both stores:

```kotlin
import com.revenuecat.purchases.kmp.ktx.awaitRestore

suspend fun restore(): Boolean =
    Purchases.sharedInstance.awaitRestore().entitlements.active.containsKey("pro")
```

[Restore purchases on iOS and Android](restore-purchases-ios-android.md) explains when to show the button and what happens when two accounts restore the same purchase.

## Step 10: Build a paywall in Compose Multiplatform

You can write the paywall yourself in shared Compose code. This screen loads the packages, shows one button per plan, buys, restores and reacts to the `pro` entitlement:

```kotlin
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.revenuecat.purchases.kmp.models.PurchasesException
import kotlinx.coroutines.launch

@Composable
fun PaywallScreen(onPro: () -> Unit) {
    val scope = rememberCoroutineScope()
    var packages by remember { mutableStateOf<List<Package>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        try {
            if (isPro()) onPro() else packages = loadPackages()
        } catch (e: PurchasesException) {
            error = e.message
        }
    }

    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Go Pro", style = MaterialTheme.typography.headlineMedium)
        packages.forEach { pkg ->
            Button(onClick = { scope.launch { if (buy(pkg)) onPro() } }) { Text(label(pkg)) }
        }
        TextButton(onClick = {
            scope.launch {
                try { if (restore()) onPro() } catch (e: PurchasesException) { error = e.message }
            }
        }) { Text("Restore purchases") }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        // Add links to your Terms of Use and Privacy Policy here.
    }
}
```

Or show a paywall that you design on the server. `purchases-kmp-ui` has a full-screen `Paywall` composable that takes `PaywallOptions` with a `dismissRequest`, and a `PaywallListener` reports purchases and restores ([source](https://github.com/RevenueCat/purchases-kmp/blob/3.10.1/revenuecatui/src/commonMain/kotlin/com/revenuecat/purchases/kmp/ui/revenuecatui/PaywallOptions.kt)):

```kotlin
import com.revenuecat.purchases.kmp.ui.revenuecatui.Paywall
import com.revenuecat.purchases.kmp.ui.revenuecatui.PaywallOptions

@Composable
fun RemotePaywall(onClose: () -> Unit) {
    val options = remember { PaywallOptions(dismissRequest = onClose) }
    Paywall(options)
}
```

RevenueDot's [paywalls guide](../docs/guides/paywalls.md) explains the editor and templates. Whichever you pick, the screen needs the billed price, the plan length, any trial terms and a restore button to pass App Review. Our [SwiftUI paywall post](swiftui-paywall.md) lists what Apple checks.

## Which option fits a KMP app

| | `purchases-kmp` SDK | `kmp-iap` library | Your own `expect`/`actual` code |
|---|---|---|---|
| What it is | Kotlin SDK over native SDKs, with a backend | Kotlin library over StoreKit 2 and Play Billing | Your Kotlin interface, your Swift and Android code |
| Server checks of purchases | Done by the backend | You build or buy them | You build them |
| Entitlements across iOS and Android | Yes | You track them | You track them |
| Ready-made paywall | `Paywall` composable | No | No |
| Renewals, refunds and webhooks | Handled by the backend | Your server, from store notifications | Your server, from store notifications |
| Code you maintain | Least | Medium | Most |

**The `purchases-kmp` SDK.** RevenueCat's SDK began as KobanKat, an independent project, and is MIT-licensed ([README](https://github.com/RevenueCat/purchases-kmp/blob/main/README.md)). Upstream is at version 4.7.0 ([changelog](https://github.com/RevenueCat/purchases-kmp/blob/main/CHANGELOG.md)), while RevenueDot's fork is at 3.10.1, so a few newer upstream features are not in the fork yet. The SDK needs a backend that speaks its API: RevenueCat, or RevenueDot.

**The `kmp-iap` library.** `kmp-iap` is an open-source KMP library that follows the OpenIAP specification and now lives in the OpenIAP monorepo, with the Maven coordinates `io.github.hyochan:kmp-iap` ([GitHub](https://github.com/hyodotdev/openiap/tree/main/libraries/kmp-iap)). Its README lists StoreKit 2 for Apple and Play Billing 9.1.0 for Google, and its examples finish a transaction after you check it on your server. It suits teams that already run a purchase server. Adapty also publishes a KMP SDK for its own backend ([GitHub](https://github.com/adaptyteam/AdaptySDK-KMP)).

**Your own `expect` and `actual` code.** You declare an interface such as `expect class Store` in common code, write the Android side against Google Play Billing, and write the iOS side in Kotlin against StoreKit or in Swift behind a small bridge. Apple describes its In-App Purchase API as a Swift-based interface that uses Swift concurrency, so the iOS side usually needs a Swift bridge ([Apple](https://developer.apple.com/documentation/storekit/in-app-purchase)). On Android, Google released Billing Library 9.0.0 in May 2026 and 9.2.1 in December 2026, and you have to keep up ([release notes](https://developer.android.com/google/play/billing/release-notes)). After that you still need receipt checks on a server, renewal and refund tracking, and one customer record across both stores. Our post on [server-side receipt validation](server-side-receipt-validation.md) shows the size of that job.

## Test before you ship

1. **Test Store first.** Create a Test Store app in RevenueDot, give its product a Test Store price, and pass its `test_` key on a debug build. A Test Store dialog replaces the store sheet. Native SDKs accept `test_` keys only in debug builds ([Test Store guide](../docs/guides/test-store.md)).
2. **App Store sandbox.** Create a sandbox tester in App Store Connect, sign in on the device, and buy. Sandbox renewals take minutes.
3. **Google Play license testers.** Add testers in Play Console, upload the app to an internal test track, and install from that track.
4. **Check the server.** After each purchase, open the customer in the dashboard and look for the active `pro` entitlement and the `INITIAL_PURCHASE` event.

Our [sandbox testing guide](sandbox-testing-in-app-purchases.md) covers each store step by step, and the [sandbox testing docs](../docs/guides/sandbox-testing.md) cover the dashboard side.

## Common errors and fixes

| Symptom | Cause | Fix |
|---|---|---|
| iOS build fails on missing `RevenueCat` or `PurchasesHybridCommon` symbols | An old pod or Swift package is still in the Xcode project or in a `cocoapods` block | Remove it, as the 3.0.0 migration guide says |
| iOS framework fails to compile or link | Some projects need a static framework | Set `isStatic = true` (Step 4) |
| Compiler reports an `ExperimentalForeignApi` opt-in error in `iosMain` | The opt-in is missing | Add the `optIn` block from Step 3 |
| Offerings are empty | Product IDs differ, the offering is not current, or the store product is not ready | Match the IDs, make the offering current, and read [products not loading](in-app-products-not-loading.md) |
| Android purchase is cancelled after a bank check | The Activity uses `singleTask` or `singleInstance` | Use `standard` or `singleTop` |
| `test_` key fails in a release build | Test Store keys work only in debug builds | Ship with the `appl_` and `goog_` keys |

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions. The code in Steps 5 to 10 runs as written with the RevenueDot SDK for Kotlin Multiplatform.

1. [Create an account](https://app.revenuedot.app/signup) on RevenueDot Cloud.
2. Add your App Store and Google Play apps with their credentials.
3. Create the products, the `pro` entitlement and the `default` offering.
4. Add `app.revenuedot.purchases:purchases-kmp-core:3.10.1` to `commonMain` and call `Purchases.configure` with your `appl_` and `goog_` keys.
5. Add a webhook under **Integrations, Webhooks** so your own server hears about purchases.

To be clear about where the KMP SDK stands: version 3.10.1 is on Maven Central, and its published files were checked after the release. Its iOS library carries `api.revenuedot.app` and RevenueDot's signing key, and its Android variant depends on RevenueDot's Android SDK 10.22.1. Real sandbox purchases have run end to end against RevenueDot Cloud on a physical iPhone and a physical Pixel, but not yet from a Kotlin Multiplatform app. Run your own sandbox purchase on both stores before you ship.

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships RevenueCat's `purchases-kmp` sets `Purchases.proxyURL = "https://api.revenuedot.app"` in common code before `configure`, keeps the default verification mode, and calls `awaitSyncPurchases()` once after the update, as the [Kotlin Multiplatform SDK guide](../docs/sdks/kotlin-multiplatform.md) shows. The [importer](../docs/migrate/importer.md) brings over offerings and customers. RevenueCat is free under $2,500 of monthly tracked revenue and then charges 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)). See the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) and the [fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator). RevenueCat is the older product, with years of production use behind its KMP SDK.

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month. See [pricing](https://revenuedot.app/pricing).

## FAQ

### Do I need CocoaPods or Swift Package Manager for purchases-kmp on iOS?

No, not since version 3.0.0. The native iOS SDK is compiled into the Kotlin library, and the 3.0.0 migration guide tells you to remove the old `PurchasesHybridCommon` pod or package. You may need `isStatic = true` on the iOS framework.

### Can I share the paywall UI between iOS and Android?

Yes. A paywall written in Compose Multiplatform runs on both platforms, and `purchases-kmp-ui` adds a `Paywall` composable that draws a server-designed paywall on Android and iOS.

### How do I use a different API key on iOS and Android in KMP?

Declare `expect val revenueDotApiKey: String` in `commonMain` and give it an `actual` value in `androidMain` and `iosMain`. Then pass it to `PurchasesConfiguration` in common code.

### Can I write KMP in-app purchases without a third-party SDK?

Yes, with `expect` and `actual` code over StoreKit and Google Play Billing, or with the open-source `kmp-iap` library. You then need your own server to check purchases, track renewals and refunds, and keep one subscription status across both stores.

### Does purchases-kmp work with a backend other than RevenueCat?

Yes. RevenueDot's build of the SDK calls `https://api.revenuedot.app` by default and needs no RevenueCat account. RevenueCat's own build works with RevenueDot when you set `Purchases.proxyURL` before `configure`.

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
