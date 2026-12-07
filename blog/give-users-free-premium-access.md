---
title: "Give users free premium access"
description: "Three ways to give free access to testers, reviewers, partners and support cases: App Store offer codes, Google Play promo codes and a server-side entitlement grant, with limits and code."
date: 2026-12-07
author: RevenueDot team
image: /blog/assets/give-users-free-premium-access/cover.svg
---

# Give users free premium access

There are three ways to give someone free premium access. On the App Store, create a free **offer code**, because Apple stopped new promo codes for in-app purchases on March 26, 2026. On Google Play, create a **promo code**, which gives a subscription a free trial of 3 to 90 days. For people you can name, such as a partner or a support case, **grant the entitlement from your server**: it works on every platform, ends on the date you choose and never touches the store.

This post is for teams that sell on both stores, often from one Flutter, React Native or Expo app, and get the same requests every month: free access for a reviewer, a creator, a beta tester, a team member or an unhappy customer. It compares the three options, gives the limits and the code, and lists the mistakes that leak premium access. Every fact about Apple, Google and RevenueCat links its source and was checked on December 7, 2026.

![Three boxes: App Store offer codes, Google Play promo codes, and a granted entitlement from your server that works on every platform](assets/give-users-free-premium-access/cover.svg)

## The short answer

- **App Store:** offer codes now "support all In-App Purchase types, including consumable, non-consumable, and non-renewing subscriptions". Since March 26, 2026 you can no longer create promo codes for in-app purchases ([Apple](https://developer.apple.com/news/?id=gf6mgrs6)).
- **Offer codes can be free.** An offer can be pay as you go, pay up front or free, for new, existing or expired subscribers ([Apple](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-offer-codes)).
- **Google Play promo codes** work for paid apps, one-time products and subscriptions. A subscription code gives a free trial of 3 to 90 days ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/6321495?hl=en)).
- **A server grant** gives an entitlement to one user until a date. RevenueCat's API and RevenueDot's answer the same call, and a grant never charges or cancels anything ([RevenueCat](https://www.revenuecat.com/docs/promotionals)).
- **Choose by audience.** Store codes suit people you do not know, such as a creator's followers. Server grants suit people you can identify by user ID.

## Which option fits which request

| Request | Best option | Why |
|---|---|---|
| A creator gives 500 followers a free month | App Store offer codes, Google Play promo codes | Codes are anonymous and each one works once |
| A reviewer or journalist needs full access | Server grant | One user, any platform, ends on a date you set |
| A support agent makes up for an outage | Server grant | Works now, without a new store purchase |
| A partner's employees get a year free | Server grant from your own sign-up flow | You check who they are; the store cannot |
| Your team and beta testers | Sandbox and license testers, or a grant | Test purchases cost nothing; a grant shows the real premium state |

The store options create a real store transaction at a price of zero, so the customer's renewal, cancellation and expiry follow the store's rules. A server grant creates no store transaction at all. That difference decides most cases.

## Option 1: App Store offer codes

Apple announced on October 29, 2025 that offer codes "build on the functionality of promo codes and provide improved configuration and customer eligibility options". From March 26, 2026 you can no longer create promo codes for in-app purchases, and existing ones work until they expire. Promo codes for a free download of a paid app still exist ([Apple](https://developer.apple.com/news/?id=gf6mgrs6)).

For a subscription, an offer code can be:

- **One-time-use codes:** unique codes created in batches of 500 to 25,000, valid for at most six months.
- **Custom codes:** a word you choose, such as `CREATOR30`, with a redemption limit of up to 25,000 at a time.
- **Free, pay as you go or pay up front**, for new, existing or expired subscribers, with up to 1,000,000 codes per app per quarter ([Apple](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-offer-codes)).

Customers redeem a code through a link, in the App Store's code redemption page or inside your app. In an app that uses the purchases SDK, one call opens Apple's redemption sheet:

```swift
// Swift: open Apple's offer code sheet from your paywall or settings.
Purchases.shared.presentCodeRedemptionSheet()
```

React Native has `Purchases.presentCodeRedemptionSheet()` and Flutter has `Purchases.presentCodeRedemptionSheet()`, both iOS only. Our post on [iOS offer codes](ios-subscription-offer-codes.md) covers creating, distributing and tracking them step by step.

**Keep in mind:** a free offer code still starts a real subscription. Unless you turn off auto-renew on the offer, the customer is charged the normal price when the free period ends. Apple's page says that without auto-renew you can only choose free offers, which gives a "commitment-free trial subscription" ([Apple](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-offer-codes)). For a gift with no surprise bill, use that setting or a server grant.

## Option 2: Google Play promo codes

Google Play promotions give a user a paid app, a one-time product or a subscription. The limits are per quarter ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/6321495?hl=en)):

- **Paid apps and one-time products:** up to 500 codes per quarter, across all non-subscription promotions in an app.
- **Subscriptions, one-time-use codes:** up to 10,000 per quarter for each subscription product.
- **Subscriptions, custom codes:** a redemption limit between 2,000 and 99,999.

A subscription code gives a free trial of between 3 and 90 days on the subscription's backwards compatible base plan, and it replaces any trial or offer on that base plan. Promotions can run for up to one year, and unused codes do not carry over to the next quarter (same source).

Where customers redeem matters. One-time-use codes work in Google Play or in your app. Custom codes work only in your app, only for subscriptions, and only for users who have never subscribed. Codes for subscriptions and one-time products need In-app Promotions in your app, which mostly means your purchase listener must accept a purchase that did not start from your paywall.

## Option 3: grant the entitlement from your server

A grant tells your purchase backend "this user has `pro` until this date". It is not a store purchase, so it works on iOS, Android and the web at once, and the stores never see it.

RevenueCat documents the behavior: a grant takes effect right away, ends by itself at the chosen time, and never cancels a subscription, charges the user, issues a refund or turns into a paid plan. A grant whose end is within two hours of an existing grant for the same entitlement is ignored as a duplicate ([RevenueCat](https://www.revenuecat.com/docs/promotionals)). RevenueDot follows the same rules on the same endpoints.

```bash
# Give user_42 the "pro" entitlement for one month (REST API v1, secret key).
curl -s -X POST "$REVENUEDOT_URL/v1/subscribers/user_42/entitlements/pro/promotional" \
  -H "Authorization: Bearer $SECRET_KEY" -H "Content-Type: application/json" \
  -d '{"duration":"monthly"}'

# Take it back early.
curl -s -X POST "$REVENUEDOT_URL/v1/subscribers/user_42/entitlements/pro/revoke_promotionals" \
  -H "Authorization: Bearer $SECRET_KEY"
```

In the app nothing changes. The next `getCustomerInfo()` shows `pro` as active, with the store set to promotional, and your usual check unlocks the features:

```ts
// React Native: the same check works for store purchases and grants.
const info = await Purchases.getCustomerInfo();
const isPro = info.entitlements.active["pro"] !== undefined;
```

Call the grant from a place you trust: your admin panel, your support tool, or the server side of a partner sign-up page. Never call it from the app, because that needs your secret key.

## Reviewers, testers and your own team

Store reviewers and testers usually do not need any of the three options.

- **Test purchases are free.** Apps from TestFlight always run in Apple's sandbox, and Google Play license testers buy with test cards, so nobody is charged. Our [sandbox testing post](sandbox-testing-in-app-purchases.md) shows each setup.
- **Reviewers who must see premium content** without buying are easiest with a demo account that has a long server grant. Write the account in the review notes. If your app has no sign-in, the anonymous user ID changes per install, so a grant cannot reach the reviewer; use a free offer code or promo code instead.
- **Your team** can use the same demo-account grant. It shows the real premium state, including the expiry date, which a hard-coded flag never does.

## Mistakes that leak premium access

1. **A hard-coded list of emails in the app.** It ships to everyone, never expires and cannot be revoked without a release. Use a grant with an end date.
2. **Grants on anonymous IDs.** An anonymous ID is tied to one install. Give access to a signed-in user ID, as described in [linking purchases to user accounts](link-in-app-purchases-to-user-accounts.md).
3. **Forgetting that free offer codes renew.** Tell creators and their followers what the price will be after the free period, or turn auto-renew off on the offer.
4. **Counting gifts as revenue.** Free access inflates subscriber counts if your charts include it. Check how your tool treats grants before you report numbers.
5. **No end date.** Every grant should end. A year is a generous partner deal; lifetime is rarely the right answer.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. All three options work with it:

- **Offer codes and promo codes** arrive as normal store transactions. RevenueDot reads the offer from Apple's and Google's data, and charts can split revenue and subscribers by **offer type**, including Offer code ([charts guide](../docs/guides/charts.md)).
- **Grants** work from the customer's page in the dashboard: **Grant an entitlement**, pick the entitlement and a duration, and the customer has access at once without being charged. The same grant is `POST /v1/subscribers/{app_user_id}/entitlements/{id}/promotional` or the v2 `grant_entitlement` action ([products and entitlements](../docs/concepts/products-and-entitlements.md), [REST API v1](../api/rest-v1.md#grant-promotional-access)).
- **Charts leave granted access out.** Granted access and Family Sharing are excluded from every money and subscription number, so a creator campaign does not look like paying growth ([charts guide](../docs/guides/charts.md)).

New apps install the [RevenueDot SDK](../docs/sdks/README.md). Its code says `import RevenueCat` because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account. On RevenueDot Cloud, Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month ([pricing](https://revenuedot.app/pricing)).

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships the RevenueCat SDK points its proxy URL at RevenueDot and keeps its code, offerings and customers. The importer brings granted entitlements across with your customers, as described in [migrating without data loss](migrating-from-revenuecat-without-data-loss.md). The [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) lists where RevenueCat is still stronger, such as years of production use.

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month.

## FAQ

### Can I still create promo codes for in-app purchases on the App Store?

No. Since March 26, 2026, App Store Connect no longer creates promo codes for in-app purchases. Use offer codes, which now support every in-app purchase type. Existing promo codes work until they expire, and promo codes for free app downloads continue ([Apple](https://developer.apple.com/news/?id=gf6mgrs6)).

### How do I give someone a free subscription on Google Play?

Create a promotion in Play Console. A subscription promo code gives a free trial of 3 to 90 days, with up to 10,000 one-time-use codes per subscription product per quarter ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/6321495?hl=en)). For access that is not a trial, grant the entitlement from your server instead.

### Does a free offer code charge the customer later?

It can. A free offer code starts a real subscription that renews at the normal price unless auto-renew is off for that offer. Apple says that with auto-renew disabled you can only choose free offers, which act as a "commitment-free trial subscription" ([Apple](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-offer-codes)).

### Does a granted entitlement cancel the user's store subscription?

No. RevenueCat's documentation says grants never cancel a subscription, charge the user, issue a refund or convert to a paid plan ([RevenueCat](https://www.revenuecat.com/docs/promotionals)). RevenueDot behaves the same way: the grant runs alongside any store purchase.

### How do I give App Review access to premium features?

Give the reviewer a demo account and grant that account the entitlement for a few months, then put the sign-in in the review notes. Our post on [testing in-app purchases](sandbox-testing-in-app-purchases.md) covers how purchases are tested without real money.

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
