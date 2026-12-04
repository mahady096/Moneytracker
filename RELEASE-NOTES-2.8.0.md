# Money Tracker v2.8.0

## Smart account details
- Account forms now show optional fields based on the selected account type.
- Gold and silver support weight, purity, and market price per gram.
- Savings and deposit products support applicable rates, recurring deposits, and maturity dates.
- Investment accounts support units, purchase price, and current unit price.
- Provident fund, pension, insurance, property, and vehicle accounts expose relevant optional details.
- Existing loan repayment and Zakat classification fields remain available.
- Account-specific details are stored on the existing account document as `accountMeta`; no new Firestore collection or migration is required.
- The entered account balance remains the source for account totals and Zakat calculations. Account metadata does not automatically add a second valuation.

## Interactive cash-flow chart
- Income and expense bars for each of the last six months are keyboard and touch accessible.
- Selecting a bar displays its month, type, and exact amount in the selected currency.
- Hovering a bar also exposes its value through the SVG title.

## Compatibility
- Existing accounts without `accountMeta` continue to work.
- No existing records or balances are rewritten.
- Service-worker cache version updated so deployed users fetch the new app assets.
