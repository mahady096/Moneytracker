# Money Tracker

**Release:** 2.13.0 Premium UI + Offline-first Stability Update

Money Tracker is an English-language personal finance PWA with accounts, income, expenses, transfers, budgets, savings goals, scheduled payments, reports, exports, Smart Financial Insights, cloud backup/restore and an admin dashboard.

**Stack:** HTML, CSS, JavaScript modules, Firebase Authentication, Cloud Firestore, optional read-only StockPulse Firebase/Supabase portfolio retrieval, Cloudflare Workers static assets.

## 2.13.0 Premium UI + Offline-first Stability Update

- Refined the visual system across dashboard, cards, forms, navigation, account panels, reports and Zakat for a consistent premium mobile-first experience.
- Improved responsive spacing, touch feedback, focus visibility, safe-area spacing and reduced-motion behavior.
- No transaction, account, Firebase, StockPulse, offline queue or data model changes.

### Offline-first stability carried forward

- Added offline-safe transaction create/edit using Firestore write batches and atomic balance increments; queued writes sync when connectivity returns.
- Added a live sync indicator for pending writes, cached data and fully synchronized state.
- Scheduled payments are not processed while offline; due processing resumes when the app reconnects.
- Fixed Savings Goal creation so fields clear only after Firestore accepts the write; failed saves retain the entered values and show an error.
- Firestore persistent local cache remains enabled. Previously synchronized data can be viewed offline; users must sign in at least once online on that device before offline access is available.
- Network-only operations (authentication for a new session, cloud backup/restore, StockPulse connect/refresh and admin messaging) still require internet.
- Service-worker cache advanced to `mw-v37`; profile version marker set to `2.13.0`.
- Existing Firestore collection names/document IDs, user data, Firebase project, StockPulse read-only behavior and Android package ID are unchanged. No data migration or Firestore Rules change is required.

## 2.11.0 Strong Offline Mode

- Offline banner (EN/BN) when the device has no network.
- Firestore queued writes: add/edit records offline; they sync when back online.
- Network-only actions (cloud backup/restore, StockPulse connect/refresh) are blocked offline with clear messages.
- On reconnect: toast, retry automatic backup and StockPulse refresh.
- Service worker `mw-v34`, profile version `2.11.0`.

## 2.10.0 Language & Insights Update

- English / বাংলা language toggle (header). Preference is stored locally and applied to navigation, auth buttons, summary labels and Smart Insights.
- Stronger Smart Insights: savings rate, spending-vs-income gap, month-over-month comparison, low-income warning, and scheduled payments due in the next 7 days.
- Service-worker cache advanced to `mw-v33`. Profile version marker set to `2.10.0`.
- Existing data model, StockPulse read-only link, Zakat, backup behavior and Android package ID are unchanged.

## 2.9.1 Stability & Accuracy Update

- StockPulse portfolio names and counts are now loaded from the existing read-only `portfolios_meta/{uid}` Firestore document. Unknown portfolio IDs present in holdings or sales history remain visible as a safe fallback; no StockPulse data is written.
- The dashboard now loads six calendar months of transaction history on first app load so the “Last 6 months” cash-flow chart has the data window it advertises. Opening Reports still expands the record window to 12 months as before.
- Updated the Money Tracker profile version marker to `2.9.1` and advanced the service-worker cache namespace to `mw-v32`.
- Existing backup cadence, retention, restore-merge behavior, Firestore collection/document IDs, Money Tracker data and Android package ID are unchanged.
- StockPulse metadata is read from its existing Firebase project. If metadata read permission is unavailable, portfolio grouping falls back to IDs present in the read-only holdings and sales rows.

## StockPulse read-only portfolio integration (introduced in 2.8.5)

- Added an optional StockPulse sign-in inside Money Tracker using the separate StockPulse Firebase project. The StockPulse password is submitted directly to Firebase Authentication; Money Tracker does not store it.
- After sign-in, Money Tracker exchanges the StockPulse Firebase ID token with the existing StockPulse Supabase auth hook and performs read-only GET requests for the signed-in user's portfolio, sales history and market prices.
- Shows Main / Sub Portfolio totals, share quantities, average buy prices, market prices, investment, current value, unrealized P/L and realized P/L where supplied by StockPulse data.
- Adds the linked StockPulse market value to Money Tracker Assets and Net Worth exactly once only when Money Tracker currency is BDT and every held share has a current market price. The linked portfolio is not written into the cash ledger and does not create buy/sell cash transactions.
- Uses a refresh on app open, manual refresh and a five-minute foreground refresh. If a refresh fails, the last successful snapshot remains visible with a stale/error status. StockPulse is unchanged, so there is no event/webhook push from StockPulse; freshness depends on these read operations.
- The integration sends no portfolio writes to StockPulse. It does not add or modify StockPulse tables, functions, rules, triggers or code. StockPulse holdings are not automatically included in Zakat; users should enter only the applicable zakatable portion manually to avoid double counting.
- No existing Money Tracker collection names, document IDs, transaction data or Android package ID are changed. At the time of introduction, the service-worker cache namespace was advanced to `mw-v29`.

## 2.5.2 final optimization notes

- Confirmed Super Admin access requires the verified `admin.moneytracker@gmail.com` account and its matching `admins/{uid}` document in both the app and Firestore rules.
- Confirmed transaction history uses Firestore cursor pagination (up to 1,000 records per page) and can load older pages on demand; reports show a warning when additional records remain unloaded.
- Advanced the service-worker cache namespace to `mw-v15` so clients fetch this release's app files.
- Updated the app's profile version marker to `2.5.2`.
- Corrected literal escaped newline formatting in the historical changelog.
- Existing user collection names and document IDs are preserved. No bulk migration or deletion is performed.

## Firebase setup

1. Enable Email/Password and Google sign-in in Firebase Authentication.
2. Create/enable Cloud Firestore.
3. Confirm `firebase-config.js` points to the existing `moneytrack-c5787` project.
4. Publish `firestore.rules` in Firebase Console → Firestore Database → Rules **before deploying this release**. The new `blockedUsers` rules are required for admin blocking.
5. Add the deployed app hostname under Firebase Authentication → Settings → Authorized domains.
6. In Google Cloud Console, restrict the Firebase Web API key by the app's HTTP referrers and only the APIs the app uses. Firebase web config is public client configuration, not a server secret.

### Super Admin setup

1. Sign in to the app with `admin.moneytracker@gmail.com`.
2. Copy that account's UID from Firebase Console → Authentication → Users.
3. In Firestore, create `admins/{UID}` (the Document ID must be the exact UID; a field named `uid` is not a substitute).
4. Sign out and sign in again. The admin dashboard is available only to the configured email and matching UID document.

## Cloud backup behavior

- Automatic backup is **not** a server-side scheduled job. It runs when the app is opened while online, no more than once every 30 days.
- Manual Cloud Backup is available at any time.
- Restore validates the backup and merges by document ID. Matching IDs are overwritten; documents not present in the backup are retained.
- Keep an independent JSON export before restoring important data.
- Large backups can still take time and consume Firestore reads/writes. The chunking strategy reduces request-size failures; it does not make backup free.

## Deploy

Push the source to the connected GitHub branch. Cloudflare Workers should deploy the static assets from `wrangler.jsonc`. Users receive web changes the next time the hosted app is opened; the service-worker cache namespace is advanced for each release (currently `mw-v37`).

## Android

- Package ID remains `com.app.moneytracker`.
- `.well-known/assetlinks.json` retains the existing signing certificate fingerprint.
- Web-only changes do not require a new APK when the Android TWA simply loads the hosted site.
- Native Android changes require a new signed build using the original keystore and an incremented versionCode. Never upload the keystore or its passwords to GitHub.

## StockPulse connection setup and verification

1. Deploy the Money Tracker source to the existing Cloudflare Pages/Workers static-assets project.
2. Open Money Tracker → Accounts → StockPulse Portfolio and sign in using the existing StockPulse email/password. Do not send the password to anyone or add it to source code.
3. The StockPulse Firebase-to-Supabase auth hook must accept requests from the Money Tracker origin and the signed-in StockPulse user must have read access to `portfolios`, `sales_history`, `dse_live_data` and `cse_market_data`. If the auth hook or Supabase RLS rejects the request, the integration will show the error and will not alter StockPulse.
4. Confirm that Money Tracker currency is BDT before expecting the StockPulse amount to be included in Net Worth. When a share price is unavailable, the partial portfolio value is shown but excluded from Net Worth to avoid understating assets.
5. Test link, refresh, disconnect, reconnect, sub-portfolio separation, sold-share quantities, and a failed-refresh stale snapshot with a non-production test account.

## Release verification still required

This source package has passed static JavaScript syntax and archive-integrity checks. It has **not** been live-tested against your Firebase production project or on a matrix of Android devices. Before public release, test with a disposable account:

- Sign up/sign in, Google sign-in and password reset.
- Existing account data and transaction editing.
- Admin access with the configured email and exact UID document.
- Block and unblock, including profile deletion/recreation attempt.
- Manual and automatic backup, backup retention, and restore with a large test dataset.
- Offline launch, service-worker update, exports and Android TWA navigation.

Do not deploy new Firestore rules until you have reviewed them and retained a separate backup of production data.


## Version 2.7.0
- Expanded account and institution types, plus expense categories.
- Fixed Zakat deductions for negative account balances and added short-term / long-term debt classification with a 12-month installment cap.
- See `RELEASE-NOTES-2.7.0.md` for testing and legacy-data behavior.


## 2.8.4 account and reporting update

- Loan Receivable and Loan Payable accounts can be created with a zero opening balance; monthly installment details are optional and EMI tracking is not required. Loan disbursements and repayments should be recorded through transfers to avoid double-counting.
- Added searchable account selectors to scheduled-payment accounts, record account filters, and custom statement account selection. Existing transfer account search remains available.
- Added custom date-range statements with account selection, statement type, category, transaction-type and note filters.
- Added CSV/Excel-compatible and HTML downloads, plus browser Print / Save as PDF.
- Account statements include opening balance, money in/out, running balance and closing balance; transfers are shown as account movements, not income or expenses.
- Existing report downloads, Firestore collection names, document IDs and existing user data are preserved. No migration or data deletion is performed.
- Advanced the service-worker cache namespace to `mw-v27`.
