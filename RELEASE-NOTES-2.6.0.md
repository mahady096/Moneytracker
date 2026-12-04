# Money Tracker v2.6.0 — Zakat Management

## Added
- Dedicated Zakat Management tab using the Hanafi method.
- User-selectable Gold or Silver Nisab, with both thresholds displayed from user-entered daily prices.
- Automatic inclusion of positive Money Tracker account balances and outstanding lent/borrowed balances.
- Separate entries for gold, silver, resale property, business inventory, zakatable investment portions, and receivables.
- Excludes personal-use and rental property itself; saved rental proceeds remain represented in account balances.
- Calculation settings and saved calculation history stored in user-scoped Firestore collections.
- Firestore rules added for the new user-owned Zakat collections.

## Important limitations
- This is an estimate, not a fatwa. Hanafi rulings can differ for receivables, long-term debt deductions, investments, jewellery, and mixed wealth.
- User must enter current gold and silver prices per gram and the Zakat due date.
- Do not enter assets already represented in account balances a second time.
- Have the calculation reviewed by a qualified Hanafi mufti before relying on it for payment.
- The current app does not contain a structured property registry; property and other non-account assets are entered in the Zakat section.

## Before deployment
- Deploy the updated Firestore rules.
- Test with a separate test account: create/delete assets, save settings/history, verify account and debt aggregation, test Gold/Silver Nisab selection, and check mobile/Android TWA layout.
- Existing user records and account IDs are not migrated or rewritten.
