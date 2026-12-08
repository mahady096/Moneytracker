# Money Tracker 2.8.5 — StockPulse Read-only Portfolio Link

- Optional StockPulse account sign-in from Money Tracker.
- Read-only portfolio and sales-history retrieval through StockPulse Firebase Authentication and the existing Supabase auth hook.
- Main / Sub Portfolio and share-level valuation display.
- Includes the StockPulse portfolio in Assets and Net Worth only when Money Tracker is set to BDT and all held share prices are available.
- Refresh on app open, manual refresh and every five minutes while the app is visible. Failed refreshes preserve the last successful snapshot.
- No writes to StockPulse data, no changes to StockPulse source/configuration/database, no Money Tracker ledger entries for StockPulse buys/sells.
- No existing Money Tracker records or Android package ID changes. Service-worker cache advanced to `mw-v29`.

Live verification is still required against the user's StockPulse account and production auth-hook/RLS settings.
