---
title: "How to set up Google Play real-time developer notifications"
description: "Set up Google Play real-time developer notifications with Pub/Sub, read the message, check push tokens, fix the org policy error and feed two backends at once."
date: 2026-12-28
author: RevenueDot team
image: /blog/assets/google-play-real-time-developer-notifications/cover.svg
---

# How to set up Google Play real-time developer notifications

To set up Google Play real-time developer notifications, create a Pub/Sub topic in Google Cloud, give `google-play-developer-notifications@system.gserviceaccount.com` the Pub/Sub Publisher role on it, add a push subscription that points at your server, and paste the full topic name into Play Console under **Monetize with Play, Monetization setup**. Then click **Send test notification**. Each message only says that a purchase changed, so your server must call `purchases.subscriptionsv2.get` with the purchase token to learn the new state.

This post is for Android, Flutter, React Native and Expo teams with a backend. It covers setup, the message, push authentication, retries, common errors and feeding two backends during a migration. Every fact about Google and RevenueCat links its source and was checked on December 28, 2026. For Apple's side, read our post on [App Store Server Notifications V2](app-store-server-notifications-v2.md).

![Two columns: the five steps to set up Google Play real-time developer notifications with Pub/Sub, and the five usual reasons they fail](assets/google-play-real-time-developer-notifications/cover.svg)

## The short answer

- **Google Play publishes to your Pub/Sub topic.** You create it in your own Google Cloud project, once for each app ([Android Developers](https://developer.android.com/google/play/billing/getting-ready#configure-rtdn)).
- **Google's account needs one role.** Grant `google-play-developer-notifications@system.gserviceaccount.com` the **Pub/Sub Publisher** role on the topic (same source).
- **The message has no status.** It carries a type and a purchase token, and Google says to call the Developer API after each one ([Android Developers](https://developer.android.com/google/play/billing/rtdn-reference)).
- **A 2xx answer acknowledges a push.** Any other status makes Pub/Sub send it again ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/push)).
- **New organizations often block the grant.** Since May 3, 2024, new Google Cloud organizations allow IAM roles only for their own domain by default ([Google Cloud](https://docs.cloud.google.com/resource-manager/docs/organization-policy/restricting-domains)).
- **Two backends can read one topic.** Give the topic two subscriptions, and each gets every message ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/pubsub-basics)).

## How to set it up, step by step

Real-time developer notifications (RTDN) tell your server about events that happen while the app is closed, such as renewals and refunds, so you do not have to poll the Developer API. Every step below comes from Google's [setup guide](https://developer.android.com/google/play/billing/getting-ready#configure-rtdn). For where RTDN fits in a whole app, see our [Android subscriptions tutorial](android-google-play-billing-subscriptions.md).

1. **Pick a Google Cloud project with the Pub/Sub API turned on.** It can be the project that holds your Play Developer API service account, or a separate one for each app.
2. **Create a topic,** for example `play-rtdn`. Its full name is `projects/{project_id}/topics/play-rtdn`. You may also create a second topic only for license tester purchases, which keeps test traffic out of production.
3. **Grant publish rights.** Open the topic's permissions, add `google-play-developer-notifications@system.gserviceaccount.com` and give it **Pub/Sub Publisher**. Do the same on a test topic. If Google Cloud refuses, see [the domain restricted sharing error](#how-to-fix-the-domain-restricted-sharing-error).
4. **Create a subscription** on the topic, with delivery type **Push** and your HTTPS endpoint.
5. **Turn on RTDN in Play Console.** Open your app, then **Monetize with Play, Monetization setup**, and select **Enable real-time notifications**.
6. **Choose the content.** **Subscriptions and voided purchases only** leaves out one-time products. **Subscriptions, voided purchases, and all one-time products** adds events such as `ONE_TIME_PRODUCT_PURCHASED`. Pick the second if you sell one-time products.
7. **Paste the full topic name** into **Default topic name**. For a test topic, select **Use the dedicated routing topic below for license test purchases** and enter its name too.
8. **Click Send test notification,** check that your endpoint got the message, and click **Save changes**.

A **push** subscription POSTs each message to your endpoint; with **pull**, your server asks Pub/Sub for messages. Google says pull is for large volumes, "which generally don't apply to RTDN" (same source). Pub/Sub's guide adds that pull suits servers that cannot offer a public HTTPS endpoint with a certificate that is not self-signed ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/subscriber)). For most apps, push to the backend that already checks purchases is the simplest choice.

## What the message looks like

A push arrives as JSON. The notification is base64 in `message.data` ([Android Developers](https://developer.android.com/google/play/billing/rtdn-reference)):

```json
{
  "message": {
    "data": "eyJ2ZXJzaW9uIjoiMS4wIiwicGFja2FnZU5hbWUiOiJjb20uZXhhbXBsZS5hcHAi...",
    "messageId": "136969346945",
    "publishTime": "2026-12-28T08:54:03.120Z"
  },
  "subscription": "projects/my-project/subscriptions/play-rtdn-push"
}
```

Decoded, `data` is a `DeveloperNotification` with `version`, `packageName`, `eventTimeMillis` and exactly one of these fields (same source):

| Field | When Google sends it | What is inside |
|---|---|---|
| `subscriptionNotification` | A subscription changed | `notificationType` (a number) and `purchaseToken` |
| `oneTimeProductNotification` | A one-time product was bought or canceled, if you chose that content | `notificationType`, `purchaseToken` and `sku` |
| `voidedPurchaseNotification` | A purchase was refunded, charged back or revoked | `purchaseToken`, `orderId`, `productType` and `refundType` |
| `testNotification` | You clicked **Send test notification** | Only `version` |
| `pendingRefundReviewNotification` | A chargeback needs your review | A `pendingRefundToken` and the order ID |

A new subscription looks like this:

```json
{
  "version": "1.0",
  "packageName": "com.example.app",
  "eventTimeMillis": "1798448043120",
  "subscriptionNotification": { "version": "1.0", "notificationType": 4, "purchaseToken": "PURCHASE_TOKEN" }
}
```

Type 4 is `SUBSCRIPTION_PURCHASED`. Our [notification pages](../docs/notifications/README.md) explain every type, such as [SUBSCRIPTION_PURCHASED](../docs/notifications/google-subscription-purchased.md), [ONE_TIME_PRODUCT_PURCHASED](../docs/notifications/google-one-time-product-purchased.md) and [VOIDED_PURCHASE](../docs/notifications/google-voided-purchase.md). Refunds have their own post: [Google Play refunds and chargebacks](google-play-refunds-and-chargebacks.md).

Google's reference warns that it may add fields, so do not parse strictly, and recommends checking `messageId` for repeats to save API calls.

## Why you must call subscriptionsv2 after every notification

The message has no state, no expiry date and, for subscriptions, no product ID. Google says these notifications "tell you only that the purchase state changed" ([Android Developers](https://developer.android.com/google/play/billing/rtdn-reference)). So for every `subscriptionNotification`, call `purchases.subscriptionsv2.get` with the package name and token. Google calls it "the source of truth for subscription management" ([Android Developers](https://developer.android.com/google/play/billing/lifecycle/subscriptions)). It returns the `subscriptionState`, such as `SUBSCRIPTION_STATE_ACTIVE`, the `acknowledgementState`, and line items with each `expiryTime`. The older `purchases.subscriptions.get` is deprecated for reading state (same source).

Reading the state from Google also means a late or repeated message cannot roll a customer back. A new purchase also needs acknowledgement within three days, or Google refunds it (same source). Our post on [acknowledging Google Play purchases](google-play-acknowledge-purchases.md) covers that, and the code below includes it.

## Node.js code that receives the push and calls subscriptionsv2

This Express handler checks the push token, decodes the message, reads the purchase with the `googleapis` package, and answers so that Pub/Sub retries only what can still succeed. It needs a Play service account; our [server-side validation post](server-side-receipt-validation.md) shows how to create one.

```js
// npm install express googleapis google-auth-library
import express from "express";
import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";

const PACKAGE_NAME = "com.example.app";
const AUDIENCE = "https://api.example.com/play/rtdn";                 // the audience set on the push subscription
const PUSH_ACCOUNT = "pubsub-push@my-project.iam.gserviceaccount.com"; // the service account set on it

const play = google.androidpublisher({
  version: "v3",
  auth: new google.auth.GoogleAuth({
    keyFile: "play-service-account.json",
    scopes: ["https://www.googleapis.com/auth/androidpublisher"],
  }),
});
const oidc = new OAuth2Client();
const seen = new Set(); // use your database in production

const app = express();
app.post("/play/rtdn", express.json(), async (req, res) => {
  // 1. Only accept pushes that carry a Google-signed token from our subscription.
  try {
    const token = (req.get("authorization") ?? "").replace(/^Bearer /, "");
    const ticket = await oidc.verifyIdToken({ idToken: token, audience: AUDIENCE }); // checks signature, expiry, issuer
    const claims = ticket.getPayload();
    if (claims?.email !== PUSH_ACCOUNT || claims.email_verified !== true) return res.sendStatus(403);
  } catch {
    return res.sendStatus(401);
  }

  // 2. Decode. A message we can never use is acknowledged, so it stops coming back.
  const { message } = req.body ?? {};
  let n;
  try {
    n = JSON.parse(Buffer.from(message.data, "base64").toString("utf8"));
  } catch {
    return res.sendStatus(204);
  }
  if (n.packageName !== PACKAGE_NAME || seen.has(message.messageId)) return res.sendStatus(204);

  try {
    if (n.testNotification) {
      console.log("Play Console test notification arrived");
    } else if (n.subscriptionNotification) {
      const { purchaseToken, notificationType } = n.subscriptionNotification;
      const { data: sub } = await play.purchases.subscriptionsv2.get({ packageName: PACKAGE_NAME, token: purchaseToken });
      await saveSubscription(purchaseToken, sub); // subscriptionState, lineItems[].expiryTime, linkedPurchaseToken

      if (sub.subscriptionState === "SUBSCRIPTION_STATE_ACTIVE" && sub.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
        await play.purchases.subscriptions.acknowledge({
          packageName: PACKAGE_NAME, subscriptionId: sub.lineItems[0].productId, token: purchaseToken, requestBody: {},
        });
      }
      console.log(`type ${notificationType}: ${sub.subscriptionState}`);
    } else if (n.oneTimeProductNotification) {
      const { purchaseToken, sku } = n.oneTimeProductNotification;
      const { data: purchase } = await play.purchases.products.get({ packageName: PACKAGE_NAME, productId: sku, token: purchaseToken });
      await saveOneTimePurchase(purchaseToken, purchase); // purchaseState 0 purchased, 1 canceled, 2 pending
    } else if (n.voidedPurchaseNotification) {
      await revokeAccess(n.voidedPurchaseNotification.purchaseToken, n.voidedPurchaseNotification.orderId);
    }
    seen.add(message.messageId);
    return res.sendStatus(204);
  } catch (e) {
    // Google does not know this token: retrying will not help.
    if ([400, 404, 410].includes(e.response?.status)) return res.sendStatus(204);
    // Anything else (Google down, our database down): answer 500 so Pub/Sub delivers it again.
    console.error(e);
    return res.sendStatus(500);
  }
});

app.listen(8080);
```

`saveSubscription`, `saveOneTimePurchase` and `revokeAccess` are your own functions. The method names match the `androidpublisher` v3 client in `googleapis`. Without push authentication, remove step 1. A fake message still cannot grant access, because the handler only trusts what Google's API returns.

## How to authenticate push requests with an OIDC token and audience

By default, anyone who learns your URL can post to it. With authentication turned on, Pub/Sub signs an OpenID Connect token and sends it in the `Authorization` header as a bearer token ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/authenticate-push-subscriptions)). The setup, from that page:

1. **Pick a service account for the token,** such as `pubsub-push@my-project.iam.gserviceaccount.com`.
2. **Grant the roles.** The Pub/Sub service agent needs **Service Account Token Creator** on that account. Whoever edits the subscription needs `iam.serviceAccounts.actAs` on it, for example through **Service Account User**.
3. **Set an audience.** On the subscription, turn on **Enable authentication**, choose the account and enter an audience. The field is optional, so set it to a value you will check, such as your endpoint URL.
4. **Check the token on your server.** Verify the signature, check that the audience and email match the subscription, and check that `email_verified` is true. Google's samples accept only `accounts.google.com` or `https://accounts.google.com` as the issuer.

`verifyIdToken` in `google-auth-library` checks the signature, expiry, audience and issuer, so the code only adds the email checks. The email matters because it ties the token to an account in your project. Google notes that a token "may be up to an hour old", so do not reject slightly old tokens.

## Retries, acknowledgement deadlines and how long messages wait

With push, your HTTP answer is the acknowledgement. Pub/Sub treats 102, 200, 201, 202 and 204 as success. Any other status, or no answer before the deadline, makes it send the message again, and it slows a failing subscription down with a delay of 100 milliseconds to 60 seconds ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/push)). These subscription settings matter for RTDN ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/subscription-properties)):

| Setting | Default | Range | What to do |
|---|---|---|---|
| Acknowledgement deadline | 10 seconds | 10 to 600 seconds | Raise it if your handler calls Google and a database before it answers |
| Message retention | 7 days | 10 minutes to 31 days | Raise it, so a long outage does not lose renewals |
| Retry policy | Retry immediately | Or exponential backoff | Use backoff; the minimum defaults to 10 seconds and the maximum to 600 |
| Dead-letter topic | Off | 5 to 100 delivery attempts | Turn it on to keep messages your code keeps failing |
| Expiration period | 31 days without activity | Or never expire | Set it to never expire, so a quiet test app keeps its subscription |

Delivery is at-least-once, so a message "may sometimes be delivered out of order or more than once" ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/subscription-overview)). The `messageId` check and the call to `subscriptionsv2.get` handle both.

## How to fix the domain restricted sharing error

The most common setup error comes at step 3. You add `google-play-developer-notifications@system.gserviceaccount.com` to the topic, and Google Cloud refuses with "One or more users named in the policy do not belong to a permitted customer."

That is domain restricted sharing, an organization policy that limits who can receive IAM roles. Google says the `iam.allowedPolicyMemberDomains` constraint is enforced by default for organizations created on or after May 3, 2024, "with your domain listed as the only allowed value" ([Google Cloud](https://docs.cloud.google.com/resource-manager/docs/organization-policy/restricting-domains)). Google's own account is outside your domain, so the grant fails. Google's RTDN guide says to add an exception for it ([Android Developers](https://developer.android.com/google/play/billing/getting-ready#configure-rtdn)). The fix, from the domain restriction page:

1. **Find someone with Organization Policy Administrator** (`roles/orgpolicy.policyAdmin`) on the organization. A project owner alone cannot change the policy.
2. **With the newer `iam.managed.allowedPolicyMembers` constraint,** add the account's principal identifier to the allowed members.
3. **With the legacy constraint,** whose allowed values are customer IDs, either set a project policy with **Override parent's policy** that lets the grant through, or remove the policy, grant the role and apply the policy again.
4. **Grant the role,** then click **Send test notification** to confirm.

In one RevenueCat community thread, Play Console failed to publish until a developer added the Google Play account to the project, and then "it is working now" ([RevenueCat Community](https://community.revenuecat.com/tips-discussion-56/google-developer-4214)).

## Why notifications never arrive

Work through these in order:

1. **The test publish fails in Play Console.** Google says to check the topic name and the Publisher role ([Android Developers](https://developer.android.com/google/play/billing/getting-ready#configure-rtdn)). A short name like `play-rtdn` instead of `projects/my-project/topics/play-rtdn` is a common slip.
2. **The test works, but your endpoint sees nothing.** Check that the topic has a push subscription and that its endpoint is your exact public HTTPS URL, then look at the subscription's delivery errors in Cloud Console.
3. **Your endpoint answers with an error.** Pub/Sub retries and backs off. A 401 or 403 from your token check usually means the audience or service account differs from what your server expects.
4. **Tests arrive, but test purchases do not.** With a dedicated license test topic, test purchases go there, and Google keeps retrying that topic instead of falling back to the default one (same source).
5. **One-time products never arrive.** The content setting is **Subscriptions and voided purchases only**.
6. **A new subscription missed earlier messages.** Only messages published after a subscription exists reach it ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/subscription-overview)).
7. **Notifications stopped after a quiet month.** A subscription with no activity, such as successful pushes, expires after 31 days by default ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/subscription-properties)).
8. **Only one app sends notifications.** RTDN is set up for each app on its own in Play Console.

## How to send notifications to two backends during a migration

Play Console takes one default topic per app, but a topic can have many subscriptions, and each gets a copy of every message ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/pubsub-basics)). To run an old and a new backend side by side, add a second push subscription with the new backend's URL. Nothing changes in Play Console.

- **Create it before you need it.** It only receives messages published after it exists.
- **Both backends call Google.** That doubles your Developer API calls, and Google warns that wasteful use can lead to quota limits ([Android Developers](https://developer.android.com/google/play/billing/getting-ready#configure-rtdn)). Skip repeated message IDs in both.
- **Let one backend act on customers.** Both can read and store, but only the old one should send emails or grant credits until you switch.
- **Check `acknowledgementState` first,** as the code above does, so the second backend skips purchases already acknowledged.

This needs the topic in a project you control. Otherwise, receive in one system and forward a copy to the other.

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. For Google Play it is the endpoint of your push subscription and does the server work in this post:

- **The URL is ready.** Each Google Play app has a notification URL, `https://api.revenuedot.app/v1/notifications/google/{app_id}` on Cloud. Give it to your push subscription and send the test notification, and the app's notification status turns **Ready**. The [Google Play setup guide](../docs/guides/google-play.md) has every step.
- **It reads the state from Google.** RevenueDot stores each raw message once by message ID, reads the purchase again with `purchases.subscriptionsv2.get` or the one-time product API, and acknowledges new purchases. Voided-purchase notifications record refunds, and a daily job asks Google for voided purchases of the last 30 days as a backup.
- **It answers Pub/Sub on purpose.** 200 when a message is handled, a repeat, for another package or about an invalid token, so Pub/Sub stops. 500 or 503 for temporary failures, so Pub/Sub delivers again.
- **Push authentication is optional.** Save `pubsub_audience` and `pubsub_service_account` on the app with the API (the dashboard has no field yet), and a push without a valid Google-signed token for them gets 401. Without both, a message RevenueDot cannot use, such as one for another package, counts as a rejected request: the app page lists it, and it never changes the notification status.
- **It forwards a copy.** With `notification_forward_url` set, RevenueDot copies the exact body of each new message to that URL in the background, with a 10-second timeout, and shows the last forward's status on the app page. The copy has no `Authorization` header, so the receiver must accept posts without a push token. See [stores/google/notifications.ts](https://github.com/revenuedot/revenuedot/blob/main/apps/server/src/stores/google/notifications.ts).

If notifications do not show up, see [store notifications not arriving](../docs/help/store-notifications-not-arriving.md).

To be clear about where this stands: one real Google Play license-tester purchase has run end to end against RevenueDot Cloud, on a physical Pixel 4a on 2026-12-07, where RevenueDot verified the token with `subscriptionsv2` and the app showed its entitlement as active. RevenueDot Cloud also processes the live production store notifications of a real app in a dual run with RevenueCat, and forwards them to RevenueCat. The other Google Play paths are tested against a copy of Google's API.

New apps install the [RevenueDot SDK](../docs/sdks/README.md). Its code says `import RevenueCat` because it is built from RevenueCat's MIT-licensed SDK, and it needs no RevenueCat account. To send a first test purchase, see [testing with Play license testers](sandbox-testing-in-app-purchases.md).

**Switching from RevenueCat? Keep your SDK and change one line.** An app that ships the RevenueCat SDK points its proxy URL at RevenueDot and keeps its code, offerings and customers. For notifications, add a second push subscription to your topic, or let RevenueDot forward each message to RevenueCat, as the [dual-run guide](../docs/migrate/dual-run.md) explains. See [migrating without data loss](migrating-from-revenuecat-without-data-loss.md) and the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat). RevenueCat is free under $2,500 of monthly tracked revenue and then charges 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)).

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month. See [pricing](https://revenuedot.app/pricing).

## FAQ

### Why can't I add google-play-developer-notifications@system.gserviceaccount.com to my topic?

Your Google Cloud organization most likely enforces domain restricted sharing, which is on by default for organizations created on or after May 3, 2024. An Organization Policy Administrator must allow the account or override the policy on the project ([Google Cloud](https://docs.cloud.google.com/resource-manager/docs/organization-policy/restricting-domains)).

### Does a Google Play notification tell me if the subscription is active?

No. It carries a notification type and a purchase token. Call `purchases.subscriptionsv2.get` with the token to get the complete status ([Android Developers](https://developer.android.com/google/play/billing/rtdn-reference)).

### Can two servers receive the same Google Play notifications?

Yes. Add a second subscription to the same topic. Each subscription gets a copy of every message published after it was created ([Google Cloud](https://docs.cloud.google.com/pubsub/docs/pubsub-basics)).

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
