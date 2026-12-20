// RevenueDot: the open-source RevenueCat alternative. Same SDK API, free to start on RevenueDot Cloud.
// This file: importing an App Store app's subscribers from Apple's notification history, in the OpenAPI document. A
// RevenueDot extension.
// Docs: https://revenuedot.app/docs/guides/app-store#import-subscribers-from-apple   Migrate from RevenueCat: https://revenuedot.app/docs/migrate
import { SECRET, en, int, listOf, ms, nms, nstr, num, obj, ok, op, param, ref, str, v2Errors } from "./common.mjs";

const P = "/v2/projects/{project_id}/apps/{app_id}";
const params = [param("ProjectId"), param("AppId")];
const SOURCE = "routes/v2/apple-history.ts";
const GUIDE = "../docs/guides/app-store.md#import-subscribers-from-apple";
const TAG = "Apps";

export const appleHistorySchemas = {
  AppleHistoryImport: obj({
    object: en(["apple_history_import"]),
    id: str("Import id (ahi_...)."),
    app_id: str(),
    status: en(["queued", "running", "done", "failed"], "`running`: the background job is working on it, a page of 20 notifications at a time. `failed`: given up (see `last_error`); start another to carry on."),
    trigger: en(["key_saved", "dashboard", "api"], "`key_saved`: the app's first In-App Purchase key was saved."),
    start_date: ms("The start of the window asked of Apple: 180 days (less 15 minutes, so the first request is inside Apple's limit) before the import was queued."),
    end_date: ms("The end of the window: when the import was queued. Later notifications arrive as usual."),
    through: { type: ["integer", "null"], description: "Apple's signed date of the last notification applied, in milliseconds. Null before the first page." },
    progress: num("The share of the window behind `through`, 0 to 1."),
    pages: int("Pages read from Apple."),
    notifications: int("Notifications read."),
    known: int("Notifications that changed or confirmed a purchase RevenueDot already had."),
    created: int("Notifications that added a purchase (and, when needed, an anonymous customer)."),
    skipped: int("Notifications with nothing to apply: refund requests, which are not answered again, and types about no purchase."),
    failed: int("Notifications that could not be applied, such as one for another bundle ID."),
    last_error: nstr("The last problem: Apple's rate limit (the import waits as Apple asks), an outage, or a notification that could not be applied."),
    created_at: ms("Queued."),
    started_at: nms("The background job first worked on it."),
    finished_at: nms("Done or given up."),
  }, ["object", "id", "app_id", "status", "trigger", "start_date", "end_date", "through", "progress", "pages", "notifications", "known", "created", "skipped", "failed", "last_error", "created_at", "started_at", "finished_at"]),
};

const example = (over = {}) => ({
  object: "apple_history_import", id: "ahi_3k9x2m7q1z8w4c5v", app_id: "app1a2b3c4d", status: "running", trigger: "api",
  start_date: 1781482500000, end_date: 1797033600000, through: 1789257600000, progress: 0.5, pages: 640, notifications: 12800,
  known: 9100, created: 3510, skipped: 190, failed: 0, last_error: null, created_at: 1797033600000, started_at: 1797033660000, finished_at: null, ...over,
});

export const appleHistoryPaths = {
  [`${P}/actions/import_apple_history`]: {
    post: op({ id: "importAppleHistory", tag: TAG, summary: "Import subscribers from Apple", security: SECRET, source: SOURCE, scopes: ["project_configuration:apps:read_write"], extension: true,
      parameters: params,
      description: `
Queues an import of the last 180 days of App Store Server Notifications Apple keeps for the app ([Get Notification History](https://developer.apple.com/documentation/appstoreserverapi/get-notification-history)). Each notification is applied as if it had just arrived, so every subscriber who bought, renewed or changed their subscription in that time exists with Apple's state, including people RevenueDot never saw. See [the guide](${GUIDE}).

- Purchases RevenueDot does not know are added (on an anonymous customer, or the one the purchase's \`appAccountToken\` names).
- Events go into each customer's history, dated when Apple signed the notification. No webhook or integration is sent, except for a notification Apple is still retrying (it never reached the server): that one is applied as if it had just arrived and announced as usual.
- Sales are recorded with their original dates. They are left out of RevenueDot Cloud's tracked revenue, as imported history is.
- Running it again changes nothing. A notification older than the state RevenueDot has never replaces it.

The import runs in the background; follow it with \`GET /v2/projects/{project_id}/apps/{app_id}/apple_history_imports\`. Saving the app's first In-App Purchase key starts one by itself.

202 with the new import. 200 with the one already queued or running (\`queued: false\`). 422 \`unprocessable_entity_error\` when the app has no In-App Purchase key; 400 for an app that is not an App Store app; 409 \`resource_locked_error\` (retryable) while the previous, failed import is still settling what it replayed.`,
      responses: {
        202: ok("The import was queued.", { allOf: [ref("AppleHistoryImport"), obj({ queued: { type: "boolean", enum: [true] } }, ["queued"])] }, { ...example({ status: "queued", through: null, progress: 0, pages: 0, notifications: 0, known: 0, created: 0, skipped: 0, started_at: null }), queued: true }),
        200: ok("An import is already queued or running.", { allOf: [ref("AppleHistoryImport"), obj({ queued: { type: "boolean", enum: [false] } }, ["queued"])] }, { ...example(), queued: false }),
        ...v2Errors(400, 401, 403, 404, 409, 422),
      } }),
  },
  [`${P}/apple_history_imports`]: {
    get: op({ id: "listAppleHistoryImports", tag: TAG, summary: "List imports from Apple", security: SECRET, source: SOURCE, scopes: ["project_configuration:apps:read"], extension: true,
      parameters: params,
      description: "The app's latest five imports from Apple's notification history, newest first, with their progress. `next_page` is always null.",
      responses: {
        200: ok("The imports.", listOf(ref("AppleHistoryImport")), { object: "list", items: [example({ status: "done", through: 1797033600000, progress: 1, finished_at: 1797037200000 })], next_page: null, url: "/v2/projects/proj18pzzkao/apps/app1a2b3c4d/apple_history_imports" }),
        ...v2Errors(401, 403, 404),
      } }),
  },
};
