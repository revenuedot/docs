---
title: "Keep your RevenueCat webhooks when you switch"
description: "Move off RevenueCat without rewriting your webhook handler: what stays the same, the event types that differ, a safe order for the switch, and how to avoid double-counting during the overlap."
date: 2026-12-07
author: RevenueDot team
image: /blog/assets/revenuecat-webhooks-switch-backend/cover.svg
---

# Keep your RevenueCat webhooks when you switch

You can keep your RevenueCat webhook handler when you move to RevenueDot. RevenueDot posts the same JSON, with the same event type names and fields, the same `X-RevenueCat-Webhook-Signature` header and the same rule that only HTTP 200 counts as delivered. You add a webhook in RevenueDot, store its new signing secret, and choose which system your handler listens to during the overlap. Three of RevenueCat's 22 event types are not sent.

This post is for teams whose backend already depends on RevenueCat webhooks: a handler that grants access, posts to Slack, feeds a data warehouse or starts emails. That backend is often the part people fear breaking most when they leave. The post lists what stays the same, what differs, the order of steps that avoids lost or doubled events, and a handler that survives both. Every fact about RevenueCat links its source and was checked on December 7, 2026.

![Three boxes: the payload keeps RevenueCat's format, delivery keeps the signature header and the 200 rule, and a short list of differences to check before the switch](assets/revenuecat-webhooks-switch-backend/cover.svg)

## The short answer

- **Same payload.** RevenueDot sends RevenueCat's webhook format, so "handlers written for RevenueCat's webhooks work unchanged" ([RevenueDot webhooks guide](../docs/guides/webhooks.md)).
- **Same delivery rules.** Only a 200 counts, each attempt waits up to 60 seconds, and an optional `Authorization` header and an HMAC signature are available on both ([RevenueCat](https://www.revenuecat.com/docs/integrations/webhooks)).
- **19 of 22 event types.** RevenueCat lists 22 types ([RevenueCat](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields)). RevenueDot does not send `TEMPORARY_ENTITLEMENT_GRANT`, `INVOICE_ISSUANCE` or `EXPERIMENT_EXPOSURE`.
- **Different event IDs.** The two systems give the same purchase different `event.id` values, so deduplicating on `event.id` alone does not stop double handling during the overlap.
- **Listen to one system at a time.** Keep RevenueCat as the source until your app update is out, log RevenueDot's events beside it, compare, then flip.

## What stays the same

| | RevenueCat | RevenueDot |
|---|---|---|
| Body | `{"api_version":"1.0","event":{...}}` | The same, with the same field names and values |
| Event names | `INITIAL_PURCHASE`, `RENEWAL`, `CANCELLATION` and the rest | The same names |
| Success | HTTP 200 only | HTTP 200 only; a 201, 204 or redirect is a failure |
| Timeout | 60 seconds | 60 seconds |
| Authorization header | Optional, set per webhook | Optional, set per webhook |
| Signature | Optional HMAC-SHA256 in `X-RevenueCat-Webhook-Signature` | HMAC-SHA256 in `X-RevenueCat-Webhook-Signature`, on every delivery |
| Filters | Event type, environment, app | Event type, environment, app |

The RevenueCat column comes from its [webhooks page](https://www.revenuecat.com/docs/integrations/webhooks); the RevenueDot column from the [webhooks guide](../docs/guides/webhooks.md). Each RevenueDot field is listed with a recorded payload in [webhook events](../api/webhook-events.md).

So the code that parses the body, reads `event.type`, finds the user with `event.app_user_id` and grants access by `event.entitlement_ids` does not change. Identifiers inside the events stay stable too: `app_user_id`, `original_app_user_id`, the store's `transaction_id` and `original_transaction_id`, and your product and entitlement IDs all carry over, because the importer brings your customers and purchases across with their existing IDs.

## What differs

Read this list before the switch, because each item can change what your handler sees.

1. **Three event types are never sent.** `TEMPORARY_ENTITLEMENT_GRANT` covers access given during a store outage; RevenueDot does not grant access it has not verified, and the SDK keeps access on the device instead ([offline entitlements](../docs/guides/offline-entitlements.md)). `INVOICE_ISSUANCE` belongs to RevenueCat's own web billing. `EXPERIMENT_EXPOSURE` is the newest type in RevenueCat's list and is not sent by RevenueDot today; `EXPERIMENT_ENROLLMENT` is.
2. **`SUBSCRIBER_ALIAS` is opt-in.** RevenueCat marks it as deprecated and says new projects do not receive it ([RevenueCat](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields)). RevenueDot sends it only to webhooks whose filter names it.
3. **The retry schedule is longer.** RevenueCat retries up to 5 times at roughly 2.5, 5, 10, 20 and 40 minutes ([RevenueCat](https://www.revenuecat.com/docs/integrations/webhooks)). RevenueDot retries 5 times after 5, 10, 20, 40 and 80 minutes, then marks the delivery failed. A handler that is down for two hours still gets its events from RevenueDot.
4. **The signature is always there.** On RevenueCat, signing is something you turn on. RevenueDot signs every delivery, so you can verify from day one. The header is `t=<unix seconds>,v1=<hex>`, where the hex is HMAC-SHA256 of `"<t>.<raw body>"` with your `whsec_` secret.
5. **Extra types are opt-in.** RevenueDot can also send funnel and paywall events, but only to webhooks whose filter names them, so a handler written for RevenueCat's types never sees them ([webhooks guide](../docs/guides/webhooks.md)).

## The safe order for the switch

The risk during a move is not a lost event. It is the same renewal handled twice, once from each system, or an event handled by neither. This order avoids both.

1. **Import your customers quietly.** The importer sends no webhooks by default, so your backend does not receive thousands of old `INITIAL_PURCHASE` events ([migrating without data loss](migrating-from-revenuecat-without-data-loss.md)).
2. **Run both systems side by side.** Point Apple's and Google's notifications at RevenueDot and let it forward each one to RevenueCat. Both systems now see every renewal, cancellation and refund, and both send webhooks.
3. **Add a RevenueDot webhook in log-only mode.** Send it to a second path, such as `/webhooks/revenuedot`, that verifies the signature, stores the event and returns 200, but grants nothing. Your RevenueCat path keeps doing the real work.
4. **Compare a week of events.** For each RevenueCat event, look for a RevenueDot event with the same `type` and `transaction_id`. Differences you cannot explain are worth fixing before you flip.
5. **Flip the source.** Make the RevenueDot path do the real work and the RevenueCat path log only. Do it in one deploy, so there is never a moment when both or neither act.
6. **Ship the app update** that sets the proxy URL. Older app versions still talk to RevenueCat, and the forwarded notifications keep RevenueCat correct for them. When nearly all active users run the new version, stop forwarding and remove the RevenueCat webhook.

If you send webhooks to a third-party tool instead of your own backend, the same order applies: add the RevenueDot webhook with the tool's URL only at step 5, and remove RevenueCat's at the same time.

## A handler that works with both

The simplest handler that survives an overlap does not trust the event's content for access. It treats the event as a signal, fetches the customer's current state, and stores that. RevenueCat recommends the same pattern: call `GET /subscribers` after any webhook, rather than writing logic for each event type ([RevenueCat](https://www.revenuecat.com/docs/integrations/webhooks)). If two systems send the same renewal, the second call writes the same state again and nothing breaks.

```js
// Node.js + Express: one handler for RevenueCat or RevenueDot webhooks.
// The event is a signal; the subscriber endpoint is the truth.
import express from "express";
import { verifySignature } from "./verify.js"; // HMAC check from the RevenueDot webhooks guide

const SOURCES = {
  revenuecat: { api: "https://api.revenuecat.com", key: process.env.RC_SECRET_KEY, secret: process.env.RC_WEBHOOK_SECRET },
  revenuedot: { api: "https://api.revenuedot.app", key: process.env.RD_SECRET_KEY, secret: process.env.RD_WEBHOOK_SECRET },
};
const ACTIVE = process.env.WEBHOOK_SOURCE ?? "revenuecat"; // flip to "revenuedot" at step 5

const app = express();
app.post("/webhooks/:source", express.raw({ type: "application/json" }), async (req, res) => {
  const src = SOURCES[req.params.source];
  if (!src) return res.sendStatus(404);
  const signature = req.get("X-RevenueCat-Webhook-Signature");
  if (src.secret && !verifySignature(req.body, signature, src.secret)) return res.status(401).send("bad signature");

  const { event } = JSON.parse(req.body.toString("utf8"));
  await saveEventLog(req.params.source, event); // keep every event for the comparison in step 4
  if (req.params.source !== ACTIVE || event.type === "TEST") return res.sendStatus(200);

  const r = await fetch(`${src.api}/v1/subscribers/${encodeURIComponent(event.app_user_id)}`, {
    headers: { Authorization: `Bearer ${src.key}` },
  });
  const { subscriber } = await r.json();
  await saveEntitlements(event.app_user_id, subscriber.entitlements); // write state, not deltas
  res.sendStatus(200);
});
app.listen(3000);
```

Two details matter here. The handler reads the **raw** body, because parsing and re-serializing JSON changes the bytes and breaks the signature check. And it returns 200 quickly: if your work is slow, queue it and answer first, because both systems stop waiting after 60 seconds.

If your handler does act on event content, for example to send a "welcome" email on `INITIAL_PURCHASE`, deduplicate on the store's `transaction_id` and `type` rather than on `event.id` during the overlap. The store's transaction ID is the same in both systems; the event ID is not.

## Test before you flip

- **A test event.** RevenueDot's dashboard has **Send test event**, which posts a signed `TEST` event to the URL. RevenueCat sends a `TEST` event from its dashboard too.
- **Real lifecycle events without a store.** RevenueDot's Test Store can create a purchase and then a renewal, cancellation or refund, each of which sends the matching webhook ([Test Store](../docs/guides/test-store.md)).
- **The delivery log.** Each RevenueDot delivery shows the request, every attempt, the status your server returned and the first 4 KB of its answer, with a Retry button ([webhooks guide](../docs/guides/webhooks.md)). If events do not arrive, see [why webhooks are not arriving](../docs/help/webhooks-not-arriving.md).

## Do it with RevenueDot

RevenueDot is an open-source backend for in-app purchases and subscriptions on the App Store, Google Play and the web. It works with the RevenueCat SDK your app already ships: you change the proxy URL, keep your code, offerings and customers, and keep your webhook handler as shown above. The [migration guide](../docs/migrate/README.md) lists every step, and [what differs](../docs/migrate/what-differs.md) lists every known difference.

A move is also a good time to check the bill. RevenueCat charges nothing under $2,500 of monthly tracked revenue and then 1% of all of it ([RevenueCat](https://www.revenuecat.com/pricing)); at $50,000 a month that is $500. On RevenueDot Cloud, Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month, so $200 at $50,000 ([pricing](https://revenuedot.app/pricing)). The [RevenueCat fee calculator](https://revenuedot.app/tools/revenuecat-fee-calculator) runs your own number. RevenueCat is the older product, with years of production use behind it, and that is worth weighing against the fee; the [comparison](https://revenuedot.app/compare/revenuedot-vs-revenuecat) lists both sides.

If you leave later, you can take everything with you: RevenueDot exports a full copy of your project ([moving projects](../docs/guides/move-projects.md)), and the server is open source under AGPL-3.0.

[Start for free on RevenueDot Cloud](https://app.revenuedot.app/signup). Building and testing are free, no card needed. Add a card when you go live; Pro costs $0 until your apps make $10,000 a month.

## FAQ

### Do I need to change my webhook handler to move off RevenueCat?

Usually not. RevenueDot sends RevenueCat's webhook format with the same event names and fields, so a handler that parses RevenueCat's events keeps working ([webhooks guide](../docs/guides/webhooks.md)). You add a new signing secret and, if you used one, the same `Authorization` header value.

### Which RevenueCat webhook events does RevenueDot not send?

Three of RevenueCat's 22 types: `TEMPORARY_ENTITLEMENT_GRANT`, `INVOICE_ISSUANCE` and `EXPERIMENT_EXPOSURE`. `SUBSCRIBER_ALIAS`, which RevenueCat has deprecated, is sent only to webhooks that ask for it by name ([RevenueCat event types](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields)).

### Will I get duplicate webhooks while both systems run?

Yes, if both systems send to handlers that act. Both see every store notification during the overlap, and each gives its events its own `event.id`. Let only one system's events change data at a time, or make your handler fetch and store the current state so a duplicate does no harm.

### How does RevenueCat retry failed webhooks?

RevenueCat retries up to 5 times with backoff, at roughly 2.5, 5, 10, 20 and 40 minutes, and only HTTP 200 counts as success ([RevenueCat](https://www.revenuecat.com/docs/integrations/webhooks)). RevenueDot also retries 5 times, after 5, 10, 20, 40 and 80 minutes.

### Do imported customers trigger webhooks?

No, by default. The importer is quiet, so your backend does not receive an `INITIAL_PURCHASE` for every imported customer. You can pass `--emit-events` if you want them ([migrating without data loss](migrating-from-revenuecat-without-data-loss.md)).

**About RevenueDot.** RevenueDot is an open-source (AGPL-3.0) backend for in-app purchases and subscriptions on the App Store, Google Play and the web. Start for free on [RevenueDot Cloud](https://app.revenuedot.app/signup): Pro costs $0 until your apps make $10,000 a month, then 0.5% of revenue above $10,000, never more than $999 a month. New apps install the [RevenueDot SDK](../docs/sdks/README.md) and pass their key. Apps that ship the RevenueCat SDK point its proxy URL at RevenueDot and keep their code, offerings and customers. Read the [quickstart](../docs/getting-started/quickstart.md) or the code on [GitHub](https://github.com/revenuedot/revenuedot).
