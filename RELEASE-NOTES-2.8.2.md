# Money Tracker v2.8.2 — Loan Payable & Unified Lend/Borrow

- Added `Loan Payable` account type, with lender name/contact, borrowed date, due date and purpose metadata.
- Loan Receivable and Loan Payable accounts automatically appear in the Lend & Borrow section.
- Lend & Borrow totals include outstanding account balances and legacy manual entries.
- Transfers into/out of loan accounts update outstanding balances using the existing account transaction flow.
- Reports include a separate Loan Payable summary.
- Existing manual Lend & Borrow records remain intact; no migration or Firestore Rules change.
- Avoid entering the same loan in both an account and the legacy manual form.
