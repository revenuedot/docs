---
title: "App Store and Google Play fees in 2026: 15%, 30% and the new tiers"
description: "What Apple and Google take from in-app purchases and subscriptions in 2026: the 30% and 15% rates, the Small Business Program, Google's new US, UK and EEA tiers, and worked examples."
date: 2026-11-30
author: RevenueDot team
image: /blog/assets/app-store-google-play-fees-2026/cover.svg
---

# App Store and Google Play fees in 2026: 15%, 30% and the new tiers

Apple takes 30% of an in-app purchase or a subscription's first year, and 15% after a subscriber has paid for a full year. Apps in Apple's Small Business Program pay 15% from the first day. Google Play takes 15% of auto-renewing subscriptions. In the US, the UK and the EEA since June 30, 2026, Google splits that 15% into a 10% service fee and a 5% billing fee. Other Google Play purchases cost between 15% and 30%, depending on your earnings, your market and when the customer installed the app.

This post is for teams that sell subscriptions on both stores, often with Flutter, React Native or Expo, and want to know what they will actually keep. It lists each store's rates, explains how to get the lower ones, works through examples, and shows where a subscription platform's fee sits on top. Every fact about Apple, Google and RevenueCat links its source and was checked on November 30, 2026.

![Two columns comparing what Apple and Google keep from a subscription: Apple 30% in year one and 15% after, or 15% in the Small Business Program; Google 15% on subscriptions](assets/app-store-google-play-fees-2026/cover.svg)

## The short answer

- **Apple, standard:** 30% of in-app purchases and of a subscription's first year of paid service, then 15% ([Apple](https://developer.apple.com/app-store/subscriptions/)).
- **Apple, Small Business Program:** 15% on everything, for developers with up to $1 million in proceeds in the prior calendar year. You must apply ([Apple](https://developer.apple.com/app-store/small-business-program/)).
- **Google Play subscriptions:** 15%. In the US, UK and EEA that is now a 10% service fee plus a 5% billing fee ([Google](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)).
- **Google Play, other purchases:** 15% on a developer's first $1 million a year in the regions with the new tiers, and up to 30% above it, depending on the install date.
- **Neither rate is automatic at the low end.** Both stores need you to enroll before the 15% rate applies to everything.
- **Subscription platforms charge on the gross.** RevenueCat's 1% is calculated before the store's cut, so it costs you more than 1% of what you receive.

## Apple's rates

Apple has two rules that decide your rate: the subscription's age and the Small Business Program.

**The one-year rule.** Apple's subscriptions page says that during a subscriber's first year "you receive 70% of the subscription price at each billing cycle, minus applicable taxes", and that after one year of paid service "your net revenue increases to 85%" ([Apple](https://developer.apple.com/app-store/subscriptions/)). The details matter for your forecast:

- Paid introductory offers, promotional offers and offer codes count as days of paid service. Free trials and renewal extensions do not.
- Days of paid service are counted per subscription group. An upgrade or downgrade inside the same group does not reset them.
- If a subscription lapses, the count stops. If it renews within 60 days, the count resumes. After 60 days, it starts again from zero.

**The Small Business Program.** Apple's program "features a reduced commission rate of 15% on paid apps and Apple In-App Purchases" ([Apple](https://developer.apple.com/app-store/small-business-program/)). You qualify if you and your associated developer accounts earned no more than $1 million in proceeds in the previous calendar year, and no more than $1 million so far in the current one. New developers qualify too. Three things trip people up:

1. **You must enroll.** An Account Holder applies, accepts the latest Paid Apps agreement and lists every associated account. Apple adjusts proceeds starting 15 days after the end of the fiscal month in which it approves you.
2. **Proceeds, not sales.** The $1 million limit counts what Apple pays you, after its commission, not what customers paid.
3. **Passing $1 million ends it for the year.** Apple says that once you pass the threshold, "the standard commission rate will apply to future sales". If you fall back under it in a later year, you can qualify again the year after.

Inside the program, Apple's subscriptions page says you receive 85% at every billing cycle "regardless of whether or not the subscription has accumulated one year of paid service". So the one-year rule only matters once you leave the program.

Apple's program page also mentions a further reduced commission of 10% under the EU's alternative terms. Those terms change several other fees too, so read Apple's EU pages before you plan around them. Our post on [selling iOS subscriptions on the web with Stripe](web-checkout-for-ios-apps-stripe.md) covers the US link-out rules.

## Google Play's rates

Google now publishes two fee tables: one for markets with its updated structure and one for the rest of the world ([Google](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)).

**In the US, the UK and the EEA (from June 30, 2026), and in Australia and Japan (from September 30, 2026):**

| What is sold | Google's fee |
|---|---|
| Auto-renewing subscriptions, any install | 10% plus a 5% billing fee |
| Other purchases, first $1 million of annual earnings | 10% plus a 5% billing fee |
| Other purchases, standard rate, installs from the rollout date | 20% plus a 5% billing fee |
| Other purchases, standard rate, older installs | 25% plus a 5% billing fee, or 20% for external web links |
| Other purchases, in the Play Games Level Up or Apps Experience programs | 15% or 20% plus a 5% billing fee, by install date |

Google says the billing fee applies "when a user completes a purchase of an in-app digital service or feature using Google Play Billing". So for a subscription sold through Google Play Billing, the total is still 15%, as it was before.

A purchase counts as a new install when the customer's first install or first update of the app from Google Play happened on or after the rollout date for their region. A customer who installed your app in 2025 is an existing install, even if they buy today.

**In every other market**, until Google rolls the new fees out there:

- Subscriptions: 15%, "regardless of revenue earned by the developer each year".
- Other purchases: 15% on the first $1 million a year for developers enrolled in the 15% service fee tier, and 30% above that.

As with Apple, the 15% tier for one-time purchases needs enrollment in Play Console. Subscriptions get 15% without it.

## What you keep: worked examples

Take a $9.99 monthly subscription and 1,000 paying subscribers, so $9,990 charged a month. Taxes are left out, because both stores deduct them by country before the commission.

| Store and case | Store fee | You receive a month |
|---|---|---|
| App Store, first year, standard | 30%, $2,997 | $6,993 |
| App Store, after one year of paid service | 15%, $1,499 | $8,492 |
| App Store, Small Business Program | 15%, $1,499 | $8,492 |
| Google Play, subscription | 15%, $1,499 | $8,492 |

A new app with no history earns 21% more per App Store subscriber in the program than outside it ($8,492 against $6,993). If you are under $1 million a year and have not enrolled, enrolling is the cheapest change you will make this year.

For annual plans, the one-year rule works in your favor. A yearly subscriber who renews once has a full year of paid service, so the second payment is at 15% even outside the program. A weekly subscriber reaches the same point after 52 paid weeks. Our post on [weekly vs annual subscriptions](weekly-vs-annual-subscriptions.md) shows which plans earn more.

Use the [App Store and Google Play fee calculator](https://revenuedot.app/tools/app-store-fee-calculator) to run your own price and subscriber count.

## Where the subscription platform's fee sits

Most subscription platforms take a share of revenue too, and they measure it before the store's cut. RevenueCat charges nothing under $2,500 of monthly tracked revenue and then 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)). In the first example above, RevenueCat's fee is 1% of $9,990, so $99.90, while you receive $6,993 from Apple. That is 1.43% of what you keep. At a 15% store rate, it is 1.18%.

The same logic applies to Adapty (1% of all revenue above $5,000 a month, per its [pricing page](https://adapty.io/pricing/)) and Qonversion (0.8% of all tracked revenue above $7,000, per its [pricing page](https://qonversion.io/pricing)). Our post on [RevenueCat pricing](revenuecat-pricing-explained.md) works through the bill from $5,000 to $1 million a month, and the [cheaper RevenueCat alternatives](https://revenuedot.app/cheaper-revenuecat-alternatives) page compares the main platforms at the same revenue.

## How to get the lower rates

1. **Enroll in Apple's Small Business Program** if your proceeds were under $1 million last year. Do it before launch, because the rate only starts after approval.
2. **Enroll in Google Play's 15% service fee tier** for one-time purchases. Subscriptions are already at 15%.
3. **Keep subscribers past their first year on iOS.** Annual plans, win-back offers and billing grace periods all protect the one-year count. Our posts on [billing grace periods](billing-grace-period-and-retry.md) and [Apple win-back offers](apple-win-back-offers.md) cover both.
4. **Check Google's install-date rule before you price one-time products** in the US, UK or EEA, because older installs pay a higher standard rate.
5. **Measure fees per store.** Charts that show revenue after store fees by store tell you which change is worth the most.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Its Revenue chart has a **Proceeds** view that takes out the tax inside each price and then the store's commission, so you see what Apple and Google actually pay you, by store. Because Apple's rate depends on your Small Business Program dates, you enter them once in the app's settings, and proceeds use 15% for every purchase and renewal inside those dates ([App Store guide](../docs/guides/app-store.md#apple-small-business-program)). The [charts guide](../docs/guides/charts.md) lists every chart, and the [subscription app metrics](subscription-app-metrics.md) post explains which ones to watch.

RevenueDot's own fee is also measured on revenue before the store's cut, but it starts later and is lower. On RevenueDot Cloud, Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. At the $9,990 in the example, the RevenueDot fee is $0. See [pricing](https://revenuedot.app/pricing) and the [RevenueCat fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator).

New apps install the [RevenueDot SDK](../docs/sdks/README.md). Its code says `import RevenueCat` because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account.

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships the RevenueCat SDK points its proxy URL at RevenueDot and keeps its code, offerings and customers. See [migrating without data loss](migrating-from-revenuecat-without-data-loss.md) and the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat). RevenueCat is the older product, with years of production use behind its SDKs, and that maturity is worth weighing against the fee.

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month.

## FAQ

### How much does Apple take from in-app subscriptions in 2026?

30% of the price during a subscriber's first year of paid service and 15% after that. Developers in the App Store Small Business Program pay 15% from the first day ([Apple](https://developer.apple.com/app-store/subscriptions/)). Taxes are deducted on top in many countries.

### How much does Google Play take from subscriptions in 2026?

15%. In the US, the UK and the EEA from June 30, 2026, and in Australia and Japan from September 30, 2026, that is a 10% service fee plus a 5% billing fee. Elsewhere it is a single 15% fee ([Google](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)).

### Is the Small Business Program automatic?

No. The Account Holder must apply in App Store Connect, accept the latest Paid Apps agreement and list any associated developer accounts. Apple adjusts proceeds starting 15 days after the end of the fiscal month in which it approves you ([Apple](https://developer.apple.com/app-store/small-business-program/)).

### Do free trials count toward Apple's one year of paid service?

No. Free trials and renewal extensions are excluded. Paid introductory offers, promotional offers and offer codes count ([Apple](https://developer.apple.com/app-store/subscriptions/)).

### Does RevenueCat charge on revenue before or after Apple's cut?

Before. RevenueCat's fee is 1% of all monthly tracked revenue once you reach $2,500 ([RevenueCat](https://www.revenuecat.com/pricing)), and tracked revenue is the amount customers paid. So the fee is 1.18% to 1.43% of what you receive, depending on the store's rate.

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
