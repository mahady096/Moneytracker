# Money Tracker 2.9.1 — Stability & Accuracy Update

## Changes
- Fixed StockPulse portfolio metadata display: read existing portfolio names and IDs from `portfolios_meta/{uid}` in the StockPulse Firebase project. Portfolio IDs found in holdings or sales history are retained as fallback groups if metadata is unavailable.
- Kept the StockPulse integration read-only. Money Tracker only reads portfolio metadata, holdings, sales history and market prices; it does not create, update or delete StockPulse records.
- Corrected the dashboard data window: six calendar months are loaded on initial app load to support the “Last 6 months” cash-flow chart. Reports continue to expand the loaded history to 12 months or the selected range as needed.
- Aligned the app profile marker to `2.9.1` and Service Worker cache namespace to `mw-v32`.

## Preserved
- Existing Money Tracker Firestore collections, document IDs and user records.
- Existing automatic cloud backup check (on app open, no more than once every 30 days), manual backup, backup retention and non-destructive restore merge behavior.
- StockPulse source project and its database are not modified.
- Android package ID `com.app.moneytracker` and existing signing identity references.
- English UI and existing feature set.

## Deployment notes
- Upload the ZIP contents to the repository root (do not nest the `Moneytracker-main` folder).
- Cloudflare static assets: root directory `.`; no build command required.
- Publish the included `firestore.rules` only if you have reviewed the rules and confirmed they match your production setup; this release does not require a Firestore rules/schema migration.
- The StockPulse Firebase user must be permitted by StockPulse's existing Firestore rules to read their own `portfolios_meta/{uid}` document. If not, the UI falls back to portfolio IDs observed in the read-only Supabase holdings and sales rows.
- No APK is included. Web/PWA updates do not require a new TWA APK when the installed app loads the same hosted site.

## Verification boundary
Static syntax, markup, CSS and archive checks are performed on this source package. A live test against production Firebase, StockPulse Auth Hook/RLS, Cloudflare deployment and a physical Android device remains a separate release smoke test.
