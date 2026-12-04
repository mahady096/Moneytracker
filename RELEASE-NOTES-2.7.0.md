# Money Tracker 2.7.0 — Money Management, Expense Tracker & Zakat Update

## What changed
- Expanded institution types and account types, including savings/current/salary accounts, recurring and fixed deposits, mobile wallets, brokerage, shares, mutual funds, sukuk/bonds, gold, provident fund, pension, insurance, property, vehicles and common loan/credit liability types.
- Added built-in expense categories for groceries, dining, fuel, utilities, phone/internet, vehicle maintenance, family, subscriptions, taxes, fees, charity, business and more. Existing custom and historical categories are retained.
- Fixed Zakat calculation so negative account balances are no longer ignored.
- Added short-term / long-term classification for loan accounts and personal borrowed debts. Short-term debt is deducted in full; long-term debt is deducted up to 12 monthly installments, capped at the outstanding amount.
- Added account-debt and personal-debt breakdowns to Zakat results and saved history.

## Legacy data behavior
- No migration rewrites, deletes, or changes existing user account, transaction, debt, budget, or Zakat records.
- Existing account liabilities and borrowed records without a repayment classification default to short-term and are deducted in full. Edit an account and set it to long-term with its monthly installment to apply the 12-month rule.
- A liability already represented by a negative account balance should not also be entered as a separate borrowed-debt record or manual deductible liability; doing so would double-count it.
- Assets already present in positive account balances should not be entered again as separate Zakat assets.

## Zakat assumptions and limitations
- Calculation method remains Hanafi, with selectable gold or silver Nisab. Gold and silver rates are entered manually by the user.
- The 2.5% calculation is an estimate and not a fatwa. Specific long-term debt, investment, receivable and property rulings can differ by case; consult a qualified local Hanafi scholar.
- Zakat due date remains user-entered. The app does not independently verify the lunar Hawl date.

## Before publishing
1. Upload the source files to the existing GitHub repository.
2. Review and deploy the included Firestore rules if they have changed (the new fields are stored in existing account/debt documents; no new collections are introduced).
3. Test using a test account: add a negative Loan account, set it to long-term with a monthly installment, compare the 12-month deduction, and test a short-term Credit Card.
4. Verify sign-in, transaction entry/edit, transfers, budgets, reports, admin panel, in-app chat and Zakat on the hosted site.
5. Existing TWA installations should receive hosted web changes after the site deploys. Build a new signed Android package only if native wrapper metadata or package version needs changing; retain package ID `com.app.moneytracker` and the original signing key.
