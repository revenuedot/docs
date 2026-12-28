---
title: "How to build a paywall in Jetpack Compose that passes review"
description: "Build a Jetpack Compose paywall for Google Play: what the subscriptions policy requires on screen, a custom Kotlin screen with store prices and trial terms, a remote Paywall, and how to test."
date: 2026-12-28
author: RevenueDot team
image: /blog/assets/jetpack-compose-paywall/cover.svg
---

# How to build a paywall in Jetpack Compose that passes review

To build a paywall in Jetpack Compose that Google Play accepts, load your subscriptions from Google Play, show each plan with its full billed price and how often it bills, say how and when a free trial turns into a paid plan, give people a clear way to close the screen, and let them reach a page where they can cancel. You can write the screen yourself in Compose or show a remote paywall that you change without an app release. Both pass review when the required text is on the screen.

This post is for Android developers adding subscriptions to a Kotlin app with Jetpack Compose, including teams that build with AI coding tools. It covers Google's rules, a custom Compose screen, a remote paywall, how to choose, and how to test. Every fact about Google and other vendors links its source and was checked on December 28, 2026. If your app also ships on iOS, Apple has its own rules, which our [SwiftUI paywall](swiftui-paywall.md) guide covers.

![Two columns: what a Jetpack Compose paywall must show on Google Play, such as the billed price and a way to close it, and two ways to build it, a custom screen or a remote paywall](assets/jetpack-compose-paywall/cover.svg)

## The short answer

- **Disclose the offer on the screen.** State the offer terms, the price and how often you bill. Google says users "should not have to perform any additional action to review the information" ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).
- **Lead with the price you bill.** Google lists annual plans that show their monthly cost most prominently as a violation (same source).
- **Say how the trial converts.** Tell people how and when a free trial becomes a paid subscription (same source).
- **Show a close button and a way to cancel.** Google flags a missing dismiss button and asks for an online way to cancel (same source).
- **Read prices from Google Play.** `formattedPrice` includes the currency sign, so every country sees its own price ([Android Developers](https://developer.android.com/reference/com/android/billingclient/api/ProductDetails.PricingPhase)).
- **Test with license testers.** Publish to a track before you create products, then buy with test cards ([Android Developers](https://developer.android.com/google/play/billing/getting-ready)).

## What Google Play checks on a subscription screen

Google's [subscriptions policy](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en) applies to "in-app promotions, splash screens, and subscription plan selection screens", so your paywall is in scope. In short, it asks for four things:

1. **The offer in full.** Disclose the offer terms, the cost, how often you bill, and whether the app needs the subscription to work. People should not have to tap anything to see this.
2. **Clear trial terms.** For a free trial or an intro price, state how long it lasts, the price, and what it includes, and say when it converts to a paid plan, what that plan costs and how to cancel before it does.
3. **A way to cancel.** The app must give access to "an easy-to-use, online method to cancel the subscription", such as a link to Google Play's subscription center in your settings.
4. **Nothing misleading.** The policy says you "must not mislead users" about your subscription.

The policy's list of violations works as a checklist. It names monthly plans that don't say they renew, annual plans that lead with a monthly cost, offers that hide the switch to a paid plan, and pricing that is only partly translated. Its examples also flag a dismiss button that is "missing or not clearly visible" and a price after the trial that is "hard to read" (same source).

Two of these are easy to miss. A paywall that only closes with the system back button is a risk. The cancel link usually lives in settings, not on the paywall, and Google's page for managing subscriptions gives the address `https://play.google.com/store/account/subscriptions`, and you can add `?sku=your-sub-product-id&package=your-app-package` to open one subscription ([Android Developers](https://developer.android.com/google/play/billing/subscriptions)). Our post on [letting users cancel in your app](let-users-cancel-subscription-in-app.md) shows both stores.

## Option 1: a custom Compose screen

A custom screen suits a fixed design or a paywall at the end of onboarding. The screen below reads the current offering from the RevenueDot SDK, shows the billed price first, writes the trial as a sentence, and has close, restore and legal links.

```kotlin
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.revenuecat.purchases.*   // the RevenueDot SDK keeps this package name
import com.revenuecat.purchases.models.Period
import com.revenuecat.purchases.models.StoreProduct
import kotlinx.coroutines.launch

@Composable
fun ProPaywall(onUnlocked: () -> Unit, onClose: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var packages by remember { mutableStateOf<List<Package>>(emptyList()) }
    var selected by remember { mutableStateOf<Package?>(null) }
    var busy by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        val offering = runCatching { Purchases.sharedInstance.awaitOfferings().current }.getOrNull()
        packages = offering?.availablePackages.orEmpty()
        selected = offering?.annual ?: packages.firstOrNull()
    }

    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        IconButton(onClick = onClose, modifier = Modifier.align(Alignment.End)) {
            Icon(Icons.Default.Close, contentDescription = "Close")
        }
        Text("Go Pro", style = MaterialTheme.typography.headlineLarge)
        Text("Unlimited projects, sync across devices and every export format.")

        packages.forEach { pkg ->
            val product = pkg.product
            OutlinedCard(
                onClick = { selected = pkg },
                border = BorderStroke(2.dp, if (pkg == selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp)) {
                    Text(product.name, style = MaterialTheme.typography.titleMedium)
                    // The billed amount is the biggest price on the card
                    Text("${product.price.formatted} ${perPeriod(product.period)}", style = MaterialTheme.typography.titleLarge)
                    if (pkg.packageType == PackageType.ANNUAL) {
                        product.formattedPricePerMonth()?.let {
                            Text("Works out to $it a month", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }

        selected?.let { Text(termsSentence(it.product), style = MaterialTheme.typography.bodySmall) }

        Button(
            onClick = {
                val pkg = selected ?: return@Button
                val activity = context.findActivity() ?: return@Button
                scope.launch {
                    busy = true
                    try {
                        val result = Purchases.sharedInstance.awaitPurchase(PurchaseParams.Builder(activity, pkg).build())
                        if (result.customerInfo.entitlements["pro"]?.isActive == true) onUnlocked()
                    } catch (e: PurchasesTransactionException) {
                        // e.userCancelled is true when the customer closed Google's sheet
                    } finally {
                        busy = false
                    }
                }
            },
            enabled = selected != null && !busy,
            modifier = Modifier.fillMaxWidth(),
        ) { Text(if (busy) "Please wait" else "Continue") }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            TextButton(onClick = {
                scope.launch {
                    val info = runCatching { Purchases.sharedInstance.awaitRestore() }.getOrNull()
                    if (info?.entitlements?.get("pro")?.isActive == true) onUnlocked()
                }
            }) { Text("Restore") }
            TextButton(onClick = { context.open("https://example.com/terms") }) { Text("Terms") }
            TextButton(onClick = { context.open("https://example.com/privacy") }) { Text("Privacy") }
        }
    }
}

fun termsSentence(product: StoreProduct): String {
    val price = "${product.price.formatted} ${perPeriod(product.period)}"
    val trial = product.defaultOption?.freePhase?.billingPeriod
        ?: return "$price. Renews automatically until you cancel in Google Play."
    val unit = unitName(trial.unit) + if (trial.value > 1) "s" else ""
    return "Free for ${trial.value} $unit, then $price. Renews automatically until you cancel in Google Play."
}

fun perPeriod(period: Period?): String = when {
    period == null -> "once"
    period.value == 1 -> "per ${unitName(period.unit)}"
    else -> "every ${period.value} ${unitName(period.unit)}s"
}

fun unitName(unit: Period.Unit): String = when (unit) {
    Period.Unit.DAY -> "day"
    Period.Unit.WEEK -> "week"
    Period.Unit.MONTH -> "month"
    Period.Unit.YEAR -> "year"
    Period.Unit.UNKNOWN -> "period"
}

fun Context.open(url: String) = startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))

fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}
```

`awaitOfferings`, `awaitPurchase` and `awaitRestore` are the SDK's coroutine helpers ([purchases-android source](https://github.com/RevenueCat/purchases-android/blob/10.23.3/purchases/src/main/kotlin/com/revenuecat/purchases/CoroutinesExtensionsCommon.kt)). The price comes from `price.formatted` and the billing period from `period`, both read from Google Play, so every country sees its own currency ([StoreProduct](https://github.com/RevenueCat/purchases-android/blob/10.23.3/purchases/src/main/kotlin/com/revenuecat/purchases/models/StoreProduct.kt)).

The trial sentence appears only when there is a trial to promise. `defaultOption`, the option the SDK buys by default, prefers the longest free trial and falls back to the base plan ([SubscriptionOptions](https://github.com/RevenueCat/purchases-android/blob/10.23.3/purchases/src/main/kotlin/com/revenuecat/purchases/models/SubscriptionOptions.kt)). `freePhase` is the first pricing phase with a price of zero ([SubscriptionOption](https://github.com/RevenueCat/purchases-android/blob/10.23.3/purchases/src/main/kotlin/com/revenuecat/purchases/models/SubscriptionOption.kt)). Google returns only offers the customer is eligible for, so someone who already had the trial sees the plain price ([Android Developers](https://developer.android.com/google/play/billing/integrate)). Our posts on [base plans and offers](google-play-base-plans-and-offers.md) and [free trial eligibility](free-trial-eligibility-ios-android.md) go deeper.

### The same screen with Google Play Billing directly

If you call the Google Play Billing Library yourself, only the data source changes. Google's current release is 9.2.1, added as `com.android.billingclient:billing-ktx` for the Kotlin helpers ([Android Developers](https://developer.android.com/google/play/billing/getting-ready)). `queryProductDetailsAsync` returns each subscription with its eligible offers ([Android Developers](https://developer.android.com/google/play/billing/integrate)). Each offer has an offer token and a time-ordered list of pricing phases, and each phase has a `formattedPrice` and a `billingPeriod` in ISO 8601 form, such as `P1M` or `P1Y` ([SubscriptionOfferDetails](https://developer.android.com/reference/com/android/billingclient/api/ProductDetails.SubscriptionOfferDetails), [PricingPhases](https://developer.android.com/reference/com/android/billingclient/api/ProductDetails.PricingPhases), [PricingPhase](https://developer.android.com/reference/com/android/billingclient/api/ProductDetails.PricingPhase)).

```kotlin
import android.app.Activity
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.ProductDetails

data class Plan(val product: ProductDetails, val offerToken: String, val price: String, val period: String, val trial: String?)

// One Plan per eligible offer; the last phase is the price that renews
fun ProductDetails.plans(): List<Plan> = subscriptionOfferDetails.orEmpty().map { offer ->
    val phases = offer.pricingPhases.pricingPhaseList
    val renewing = phases.last()
    val free = phases.dropLast(1).firstOrNull { it.priceAmountMicros == 0L }
    Plan(this, offer.offerToken, renewing.formattedPrice, renewing.billingPeriod, free?.billingPeriod)
}

// Opens Google's purchase sheet for the plan the customer picked
fun buy(activity: Activity, client: BillingClient, plan: Plan) {
    val params = BillingFlowParams.newBuilder()
        .setProductDetailsParamsList(listOf(
            BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(plan.product)
                .setOfferToken(plan.offerToken)
                .build()
        ))
        .build()
    client.launchBillingFlow(activity, params)
}
```

The purchase arrives in `PurchasesUpdatedListener`. Google says to verify it, grant access, and acknowledge it ([Android Developers](https://developer.android.com/google/play/billing/integrate)). A purchase you never acknowledge is refunded, as our post on [acknowledging Google Play purchases](google-play-acknowledge-purchases.md) explains. Google also warns that cached `ProductDetails` can make `launchBillingFlow()` fail (same source). Our [Android subscriptions tutorial](android-google-play-billing-subscriptions.md) covers the server side.

## Option 2: a remote paywall with purchases-ui

A remote paywall is designed in a dashboard and sent to the app as data, and the app draws it with native Compose views. You can change it without a release and test two designs against each other.

The `purchases-ui` library draws these paywalls in three ways, all in the package `com.revenuecat.purchases.ui.revenuecatui` ([source](https://github.com/RevenueCat/purchases-android/tree/10.23.3/ui/revenuecatui/src/main/kotlin/com/revenuecat/purchases/ui/revenuecatui)):

- **`Paywall(options)`** is a full-screen composable for your own navigation. `PaywallOptions.Builder` takes the function to call when it closes, and `setListener` reports purchases and restores ([PaywallOptions](https://github.com/RevenueCat/purchases-android/blob/10.23.3/ui/revenuecatui/src/main/kotlin/com/revenuecat/purchases/ui/revenuecatui/PaywallOptions.kt)).
- **`PaywallDialog(options)`** shows the paywall as a dialog, full screen on phones. `setRequiredEntitlementIdentifier` makes it appear only for customers without that entitlement ([PaywallDialog](https://github.com/RevenueCat/purchases-android/blob/10.23.3/ui/revenuecatui/src/main/kotlin/com/revenuecat/purchases/ui/revenuecatui/PaywallDialog.kt)).
- **`PaywallActivityLauncher`** opens the paywall in its own activity and returns a `PaywallResult`. The source says to create it in the activity's `onCreate` ([PaywallActivityLauncher](https://github.com/RevenueCat/purchases-android/blob/10.23.3/ui/revenuecatui/src/main/kotlin/com/revenuecat/purchases/ui/revenuecatui/activity/PaywallActivityLauncher.kt)).

```kotlin
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import com.revenuecat.purchases.ui.revenuecatui.*
import com.revenuecat.purchases.ui.revenuecatui.activity.*

// In your navigation: a full-screen paywall
@Composable
fun PaywallScreen(onDone: () -> Unit) {
    Paywall(PaywallOptions.Builder(dismissRequest = onDone).build())
}

// At launch: a dialog only for customers without Pro
@Composable
fun UpsellOnLaunch(onClosed: () -> Unit) {
    PaywallDialog(
        PaywallDialogOptions.Builder()
            .setRequiredEntitlementIdentifier("pro")
            .setDismissRequest(onClosed)
            .build()
    )
}

// From an activity: its own screen, with a result
class MainActivity : ComponentActivity(), PaywallResultHandler {
    private lateinit var paywallLauncher: PaywallActivityLauncher

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        paywallLauncher = PaywallActivityLauncher(this, this)
        setContent { HomeScreen(onUpgrade = { paywallLauncher.launch() }) }
    }

    override fun onActivityResult(result: PaywallResult) {
        when (result) {
            is PaywallResult.Purchased, is PaywallResult.Restored -> showProFeatures()
            is PaywallResult.Cancelled, is PaywallResult.Error -> Unit
        }
    }
}
```

Google's rules still apply. Put the billed price and the trial sentence in the text. In this version of the library, `setShouldDisplayDismissButton` on `PaywallOptions` is ignored for component paywalls, the format RevenueDot serves, so the close button has to be part of the design itself (same source). Check the final screen on a phone before you submit.

## Which option to choose

| | Custom Compose screen | Remote paywall |
|---|---|---|
| Change without an app release | No | Yes |
| A/B test designs | Only with your own flags | Yes, from the dashboard |
| Layout control | Full | Within the editor's components |
| Prices and trial text | You write them | The template fills them in |
| Close button | You add it | You add it to the design |
| Same design on iOS | No, you build it again in SwiftUI | Yes |

Our [paywall A/B testing guide](paywall-ab-testing-guide.md) explains what to test first, and [paywall best practices for 2026](paywall-best-practices-2026.md) collects the layouts that measured best.

## How to test a Compose paywall before you submit

1. **Publish one build to a track first.** Google says you must publish a version that includes the Billing Library to any track, including internal testing, before you can set up products in Play Console ([Android Developers](https://developer.android.com/google/play/billing/getting-ready)).
2. **Add license testers.** They can sideload debug builds if the package name matches Play Console, and they pay with test cards that charge no real money ([Android Developers](https://developer.android.com/google/play/billing/test/setup)).
3. **Have every tester opt in.** Each tester opens the track's opt-in link, and a new release can take a few hours to reach them (same source).
4. **Watch the clock on renewals.** For license testers, a monthly plan renews every 5 minutes, a yearly plan every 30 minutes, and a free trial lasts 3 minutes. A purchase that is not acknowledged is refunded after 3 minutes ([Android Developers](https://developer.android.com/google/play/billing/test/subscriptions)).
5. **Test the trial more than once.** The Play Billing Lab app lets a license tester redeem a free trial again (same source) and change their Play country, so you can check long prices and other currencies ([Android Developers](https://developer.android.com/google/play/billing/test/setup)).
6. **Try a normal account too.** Google advises it, so the app doesn't depend on test-only behavior ([Android Developers](https://developer.android.com/google/play/billing/test)).

When the paywall shows no plans, the cause is almost always setup: no build on a track, a package name that doesn't match, a tester who has not opted in, or an inactive product. Our guides to [products that won't load](in-app-products-not-loading.md) and [sandbox testing](sandbox-testing-in-app-purchases.md) walk through each one.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Both options above work with it:

- **Custom screens.** The code in option 1 runs as written with the [RevenueDot SDK for Android](../docs/sdks/android.md): add `app.revenuedot.purchases:purchases:10.23.3` from Maven Central and pass your `goog_` key. RevenueDot verifies each purchase with Google and grants the entitlement. See [Connect Google Play](../docs/guides/google-play.md).
- **Remote paywalls.** The [paywalls guide](../docs/guides/paywalls.md) describes eleven templates and an editor with Restore and close buttons. Add `purchases-ui` from the same group and publish a paywall to an offering.
- **Experiments.** [Experiments](../docs/guides/experiments.md) show each customer one of two to four offerings, each with its own paywall, and compare conversion, revenue and retention.

To be clear about where this stands: a real Google Play license-tester purchase ran end to end against RevenueDot Cloud on a physical Pixel 4a on December 7, 2026. The app came from Play internal testing, bought a monthly plan in Google's purchase sheet, and the app then showed Pro as active. RevenueDot paywalls have been rendered by the UI SDK on the iOS simulator, but not yet on an Android device or emulator. The rest of the Google Play handling is tested against a copy of Google's API.

New apps install the [RevenueDot SDK](../docs/sdks/README.md). Its Kotlin code imports `com.revenuecat.purchases` because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account.

**Switching from RevenueCat? Keep your SDK and change one line.** An Android app that ships the RevenueCat SDK sets `Purchases.proxyURL` to RevenueDot's address before `Purchases.configure`, turns entitlement verification off, and keeps its code, offerings and customers. The [Android guide](../docs/sdks/android.md#switching-from-revenuecat-keep-your-sdk-and-change-one-line) has the full diff. RevenueCat paywalls are not imported, so you rebuild them in the editor. See the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) and the [fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator). RevenueCat is free under $2,500 of monthly tracked revenue and then charges 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)).

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month. See [pricing](https://revenuedot.app/pricing).

## FAQ

### What must an Android subscription paywall show to pass Google Play review?

The offer terms, the price and how often you bill, all visible without an extra tap. For a trial, show how long it lasts and when and at what price it converts. Add a visible close button, and give people a way to cancel inside the app ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).

### Can I show the monthly price of a yearly plan on Google Play?

Yes, as long as it is not the most prominent price. Google lists annual plans that mainly show a monthly cost as a violation, so make the yearly total larger and put the monthly figure under it ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).

### Why does my Compose paywall show no products?

Usually the setup is the cause. The app must be on a track before you can create products ([Android Developers](https://developer.android.com/google/play/billing/getting-ready)), and the package name must match Play Console while testers on a track opt in ([Android Developers](https://developer.android.com/google/play/billing/test/setup)). Our guide to [products that won't load](in-app-products-not-loading.md) lists every cause.

### Can I change my Android paywall without an app update?

Only with a remote paywall. A custom Compose screen is compiled into the app, while a paywall drawn by `Paywall` or `PaywallDialog` comes from the server and can change without a release.

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
