# Money Tracker 2.8.4 — Account & Reporting Update

## Changes
- Allow Loan Receivable and Loan Payable accounts to start with a zero opening balance. Monthly installment details are optional; EMI tracking is not required.
- Record loan disbursement and repayment through account transfers; a Loan Payable transfer out increases the receiving bank/cash balance and records the liability as negative.
- Add searchable account pickers for scheduled payments, record account filtering, and custom statement account selection. Transfer source/destination search is retained.
- Add custom date-range statement exports with account, statement type, category, transaction type, and note filters.
- Export statements as CSV (Excel-compatible) or HTML; use Print / Save as PDF for PDF output.
- Account statements show opening balance, date, transaction ID, description, money in/out, running balance, and closing balance.
- Transfers are account movements, not income or expenses.

## Compatibility and safety
- Existing report download actions remain available.
- No Firestore schema migration, collection rename, document ID rewrite, or user-data deletion is included.
- The service-worker cache namespace is advanced to `mw-v27`.
