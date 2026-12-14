---
title: "How to build a paywall in React Native and Expo that passes App Review"
description: "Build a React Native or Expo paywall for iOS and Android: what Apple and Google require, a custom screen, a remote paywall, and why reviewers see no products."
date: 2026-12-14
author: RevenueDot team
image: /blog/assets/react-native-expo-paywall/cover.svg
---

# How to build a paywall in React Native and Expo that passes App Review

To build a paywall in React Native or Expo, load your products from the store, show each plan with its full billed price and length, explain any free trial in a full sentence, and add a restore button and links to your Terms of Use and Privacy Policy. You can draw that screen yourself as a React component, or show a remote paywall that you design on a server and change without an app release. In Expo, both need a development build, because Expo Go cannot run the native store code.

This post is for teams that sell subscriptions on the App Store and Google Play from one React Native or Expo codebase. It covers what each store requires on the screen, a custom paywall component, a remote paywall with `react-native-purchases-ui`, what Expo Go can and cannot do, and the reasons App Review most often reports an empty paywall. Every fact about Apple, Google, Expo and RevenueCat links its source and was checked on December 14, 2026.

![Two columns: what a React Native paywall must show, such as the full billed price and a restore button, and how to build and test it, a custom component or a remote paywall in a development build](assets/react-native-expo-paywall/cover.svg)

## The short answer

- **Show the billed price first.** On iOS, the amount that will be billed must be the most prominent price, and a per-month breakdown must be smaller ([Apple](https://developer.apple.com/app-store/subscriptions/)).
- **Explain the trial in words.** Both stores want the trial length and the price after it on the screen ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).
- **Add restore, Terms and Privacy.** Apple requires a way for current subscribers to restore, and links to both documents in your app and your App Store listing ([Apple](https://developer.apple.com/app-store/subscriptions/)).
- **Read prices from the store.** Use `priceString` from `react-native-purchases`, so every country sees its own currency.
- **Use a development build, not Expo Go.** Expo's own guide says in-app purchases need a development build ([Expo](https://docs.expo.dev/guides/in-app-purchases/)).
- **Plan for the empty paywall.** The most common React Native rejection in Apple's forums is a reviewer who sees no prices, so show a clear error and a retry instead of a blank screen.

## What the stores require on a paywall

Most paywall rejections come from missing text, not from bad code. Apple's subscriptions page says the sign-up screen must include the subscription's name and length and what the customer gets, the full renewal price shown clearly and in the local currency, and a way for current subscribers to sign in or restore. It adds that your app and your App Store metadata must link to your Terms of Use and Privacy Policy ([Apple](https://developer.apple.com/app-store/subscriptions/)). Most teams put both links on the paywall, because that is where a reviewer looks for them.

Apple has two more rules that shape the layout. The amount that will be billed must be the most prominent price, so a yearly plan shows its yearly total first and any "per month" figure sits below it in a smaller size. For a free trial, the purchase flow must say how long the trial lasts and what is billed once it ends (same source). Guideline 3.1.2(c) also says that before you ask anyone to subscribe, you should "clearly describe what the user will get for the price" ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#subscriptions)).

Google Play's subscriptions policy asks for the same facts in its own words: the cost, how often you bill, the renewal terms, whether the app needs a subscription to work, how and when a trial turns into a paid plan, and how to cancel. It names one layout as a violation: a yearly plan that shows its price most prominently as a monthly cost. And it says that users "should not have to perform any additional action to review the information" ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)). So the price cannot hide behind a "See details" link.

Our post on [submitting your first in-app purchase for App Review](submit-first-in-app-purchase-for-review.md) has the full checklist, and [Apple's free-trial toggle rejection](apple-free-trial-toggle-rejection.md) explains why a switch that adds or removes the trial gets rejected.

## Option 1: build the paywall as a React component

A custom component is the right choice when your design is fixed or when the paywall is one step of an onboarding flow you already built. The component below reads the current offering, shows one row per plan with the billed price first, writes the trial as a full sentence, and includes restore and both links. It uses `react-native-purchases`, so the same code runs on iOS and Android. We checked every method and field name against the published package.

```tsx
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";
import Purchases, { PACKAGE_TYPE, PurchasesPackage, PurchasesStoreProduct } from "react-native-purchases";

const PERIOD: Record<string, string> = { P1W: "week", P1M: "month", P3M: "3 months", P6M: "6 months", P1Y: "year" };
const periodWord = (p: PurchasesStoreProduct) => PERIOD[p.subscriptionPeriod ?? ""] ?? "period";

// One full sentence about the trial and the price after it, or null when there is no free trial.
function trialLine(p: PurchasesStoreProduct): string | null {
  const intro = p.introPrice;
  if (!intro || intro.price !== 0) return null;
  const n = intro.periodNumberOfUnits;
  const unit = intro.periodUnit.toLowerCase(); // day, week, month or year
  return `Free for ${n} ${unit}${n === 1 ? "" : "s"}, then ${p.priceString} each ${periodWord(p)}. Cancel at any time.`;
}

export function Paywall({ onUnlocked }: { onUnlocked: () => void }) {
  const [plans, setPlans] = useState<PurchasesPackage[] | null>(null);
  const [selected, setSelected] = useState<PurchasesPackage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setError(null);
    try {
      const list = (await Purchases.getOfferings()).current?.availablePackages ?? [];
      if (list.length === 0) throw new Error("No plans are available right now.");
      setPlans(list);
      // Select the yearly plan when there is one.
      setSelected(list.find((p) => p.packageType === PACKAGE_TYPE.ANNUAL) ?? list[0]);
    } catch (e: any) {
      setError(e.message ?? "Could not load plans.");
    }
  }
  useEffect(() => { load(); }, []);

  async function buy() {
    if (!selected) return;
    setBusy(true);
    try {
      const { customerInfo } = await Purchases.purchasePackage(selected);
      if (customerInfo.entitlements.active["pro"]) onUnlocked();
    } catch (e: any) {
      if (!e.userCancelled) setError(e.message ?? "The purchase failed.");
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    const info = await Purchases.restorePurchases();
    if (info.entitlements.active["pro"]) onUnlocked();
    else setError("We found no active subscription for this store account.");
  }

  // Never show a blank screen: a reviewer reports that as "failed to load any subscription plans".
  if (error) return (<View><Text>{error}</Text><Pressable onPress={load}><Text>Try again</Text></Pressable></View>);
  if (!plans) return <ActivityIndicator />;

  const trial = selected ? trialLine(selected.product) : null;
  return (
    <View>
      <Text>Get Pro</Text>
      <Text>Unlimited projects, sync on every device, and no ads.</Text>
      {plans.map((p) => (
        <Pressable key={p.identifier} onPress={() => setSelected(p)}>
          {/* The billed amount is the big number; the monthly breakdown stays small. */}
          <Text>{p.product.priceString} per {periodWord(p.product)}</Text>
          {p.packageType === PACKAGE_TYPE.ANNUAL && p.product.pricePerMonthString ? (
            <Text>Same as {p.product.pricePerMonthString} a month</Text>
          ) : null}
        </Pressable>
      ))}
      {trial ? <Text>{trial}</Text> : null}
      <Pressable disabled={busy} onPress={buy}><Text>{trial ? "Start free trial" : "Continue"}</Text></Pressable>
      <Pressable onPress={restore}><Text>Restore purchases</Text></Pressable>
      <Pressable onPress={() => Linking.openURL("https://example.com/terms")}><Text>Terms of Use</Text></Pressable>
      <Pressable onPress={() => Linking.openURL("https://example.com/privacy")}><Text>Privacy Policy</Text></Pressable>
    </View>
  );
}
```

Styles are left out so the structure is easy to read. Three details in this code matter more than they look.

**The trial line depends on eligibility.** On iOS, a customer who already used a trial in the same subscription group does not get another one. On Android, Google only returns offers the customer can use. `Purchases.checkTrialOrIntroductoryPriceEligibility` answers the question on iOS, and our post on [free trial eligibility](free-trial-eligibility-ios-android.md) shows how to use it, so the button says "Start free trial" only to people who will get one.

**Prices come from the store.** `priceString` is already formatted in the customer's currency. A price typed into your code is wrong in most countries, and it goes stale the day you change the price in App Store Connect or Play Console.

**The error state is part of the design.** A blank paywall is the most common way a React Native app fails review, as the next sections show. A message with a retry button tells the reviewer, and you, that the store returned nothing.

If you prefer `expo-iap` or `react-native-iap`, the layout is the same, but you load products yourself and need your own server to check purchases. Our comparison of [react-native-iap, expo-iap and react-native-purchases](react-native-iap-vs-expo-iap-vs-react-native-purchases.md) explains the trade-offs.

## Option 2: show a remote paywall

A remote paywall is designed in a dashboard and sent to the app as data, and the app draws it with native views. You can change the headline, the plan order or the whole layout without a release, and you can test two designs against each other.

The `react-native-purchases-ui` package draws these paywalls. `RevenueCatUI.presentPaywall()` opens the paywall full screen and returns a `PAYWALL_RESULT`. `RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier: "pro" })` opens it only when the customer does not have `pro`. `<RevenueCatUI.Paywall>` is a component you place inside your own screen, with callbacks for each step. We checked these names in the published package's type definitions.

```tsx
import RevenueCatUI, { PAYWALL_RESULT } from "react-native-purchases-ui";

// Show the paywall only to customers without Pro, then react to the result.
async function openPaywall() {
  const result = await RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier: "pro" });
  if (result === PAYWALL_RESULT.PURCHASED || result === PAYWALL_RESULT.RESTORED) unlockPro();
}

// Or place it inside your own screen, for example as the last onboarding page.
export function OnboardingPaywall() {
  return (
    <RevenueCatUI.Paywall
      onPurchaseCompleted={({ customerInfo }) => { if (customerInfo.entitlements.active["pro"]) unlockPro(); }}
      onRestoreCompleted={({ customerInfo }) => { if (customerInfo.entitlements.active["pro"]) unlockPro(); }}
      onDismiss={() => goToFreeVersion()}
    />
  );
}
```

The component also has `onPurchaseStarted`, `onPurchaseCancelled`, `onPurchaseError` and `onRestoreError`, so you can log every step. The store rules still apply: the design needs the billed price, the trial sentence, restore, and the Terms and Privacy links. Check the final screen on a phone before you submit.

## Expo Go, development builds and TestFlight

Expo's in-app purchases guide lists two libraries, `react-native-purchases` and `expo-iap`, and says both need a development build, because "native code is not configurable when using Expo Go" ([Expo](https://docs.expo.dev/guides/in-app-purchases/)).

`react-native-purchases` still loads in Expo Go, but in a limited mode. RevenueCat's Expo guide says the SDK switches to a JavaScript "Browser Mode" that does not use the native store, that you must configure it with a Test Store key there, and that paywalls and Customer Center "render a placeholder instead of the real UI" ([RevenueCat](https://www.revenuecat.com/docs/getting-started/installation/expo)). The package's code matches that: in Expo Go it rejects any key that is not a Test Store key, buys simulated packages, and `<RevenueCatUI.Paywall>` shows a box titled "Preview Paywall".

So use each environment for one job:

| Where it runs | What you can test |
|---|---|
| Expo Go | The flow around the paywall, with Test Store products and a placeholder remote paywall |
| Development build on a device | Real store products, sandbox purchases, the real remote paywall |
| TestFlight and Play internal testing | The build App Review will see, with sandbox or license-tester accounts |

Our [React Native and Expo subscriptions tutorial](react-native-expo-subscriptions-tutorial.md) sets up the development build and both stores, and [testing in-app purchases](sandbox-testing-in-app-purchases.md) covers sandbox accounts and license testers.

## Why App Review sees an empty paywall

Apple's developer forums have several 2026 threads from React Native developers whose paywall worked in TestFlight but showed no plans to the reviewer:

- In [one thread from May 2026](https://developer.apple.com/forums/thread/827016), a React Native app was rejected under guideline 2.1 because "the subscription screen failed to load any subscription plans". The developer's subscriptions were still "Waiting for Review", and one product had been rejected for not being attached to a binary. Other developers, one using RevenueCat offerings, replied that they saw the same thing.
- In [a July 2026 thread](https://developer.apple.com/forums/thread/837811), an Expo app with the RevenueCat SDK showed "—" instead of prices during review, although all four products were attached to the version and the agreements were active. The thread has no answer.
- In [a November 2025 thread](https://developer.apple.com/forums/thread/808726), the reviewer could see the offerings but could not buy. Apple's rejection told the developer to validate receipts against production first and fall back to sandbox, and to make sure the Account Holder had accepted the Paid Apps Agreement. The subscriptions were not yet approved, because Apple had flagged duplicate promotional images.

None of these threads has a confirmed fix, so treat them as a checklist rather than a diagnosis. Before you submit, attach every new subscription to the app version, fill in each product's review screenshot and metadata, accept the Paid Apps Agreement, and make sure your server accepts sandbox purchases from a production build. Then make the paywall fail visibly, with a message and a retry, so a reviewer sees an error you can act on rather than a black screen. [Why in-app products fail to load](in-app-products-not-loading.md) lists the causes on both stores.

## Which option to choose

| | Custom component | Remote paywall |
|---|---|---|
| Change without an app release | No | Yes |
| A/B test two designs | Only with your own flags | Yes, from the dashboard |
| Works in Expo Go | Yes, with Test Store products | Shows a placeholder |
| Full control of layout and animation | Yes | Within the renderer's components |
| Store rules | You add every element | The editor helps, but you still check |

Many teams start with a component and move to a remote paywall once they want to run tests. The [paywall A/B testing guide](paywall-ab-testing-guide.md) explains what to test first, and [paywall best practices for 2026](paywall-best-practices-2026.md) collects the layouts that measured best.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Both options above work with it:

- **Custom components.** The code in option 1 runs as written with the [RevenueDot SDK for React Native](../docs/sdks/react-native.md), which installs under the name `react-native-purchases` through an npm alias. In Expo Go it buys with a Test Store key.
- **Remote paywalls.** The [paywalls guide](../docs/guides/paywalls.md) describes a gallery of eleven templates and a visual editor with a Restore purchases button. Publish a paywall to an offering, and the app shows it with `react-native-purchases-ui`, installed the same way.
- **Experiments.** [Experiments](../docs/guides/experiments.md) show each customer one of up to four offerings, each with its own paywall, and compare conversion and revenue.

To be clear about where this stands: RevenueDot paywalls have been rendered by the UI SDK on the iOS simulator, but not yet in a React Native app on a device. Real sandbox purchases have run end to end against RevenueDot Cloud on a physical iPhone and on a physical Android phone through Google Play internal testing.

New apps install the [RevenueDot SDK](../docs/sdks/README.md). Its code imports `react-native-purchases` because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account.

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships the RevenueCat SDK awaits `Purchases.setProxyURL` with RevenueDot's address before `configure`, and keeps its code, offerings and customers. RevenueCat paywalls are not imported, so you rebuild them in the editor. See [leaving RevenueCat with a Flutter or React Native app](leave-revenuecat-flutter-react-native.md), the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) and the [fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator). RevenueCat is free under $2,500 of monthly tracked revenue and then charges 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)).

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month. See [pricing](https://revenuedot.app/pricing).

## FAQ

### Can I test in-app purchases in Expo Go?

Only with simulated purchases. Expo says in-app purchases need a development build ([Expo](https://docs.expo.dev/guides/in-app-purchases/)). In Expo Go, `react-native-purchases` runs in browser mode with a Test Store key, and remote paywalls show a placeholder ([RevenueCat](https://www.revenuecat.com/docs/getting-started/installation/expo)).

### What must a React Native subscription paywall show to pass App Review?

The plan's name and length, what the customer gets, the full billed price as the most prominent price, the trial length and the price after it, a restore button, and links to your Terms of Use and Privacy Policy ([Apple](https://developer.apple.com/app-store/subscriptions/)). Google Play also asks you to say how to cancel ([Google Play](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en)).

### Why does my paywall work in TestFlight but show no products to App Review?

Developers in Apple's forums report it most often when new subscriptions are not yet approved or not attached to the submitted version. Attach every product, complete its metadata, accept the Paid Apps Agreement, and show an error with a retry instead of an empty screen ([Apple forums](https://developer.apple.com/forums/thread/827016)).

### Can I change my React Native paywall without an app update?

Yes, with a remote paywall drawn by `react-native-purchases-ui`. The design lives on a server and reaches customers the next time the app fetches offerings. A custom component needs a new release for every change.

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
