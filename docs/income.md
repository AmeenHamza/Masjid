# Total income

Decided by the owner in December 2026. Total income of a month is:

| Part | From | Which month |
| --- | --- | --- |
| Donations | Donations | The same month |
| Shop rent | Payments in Shop Records | The rent of the month **before**, because rent is collected in the month after it |
| Other income | Income Records | The same month |

Not part of it: Ramadan donations, fitrah and zakat of the Ramadan section, and project money. They have their own pages.

`getIncome` in `src/lib/calculations/income.ts` is the only calculation. The dashboard, the Home page, the Income page, its PDF and the PDF of Income Records all use it. A year is always its twelve months added up.

Each part is a collection of its own, so no record is counted twice. The site cannot notice that somebody wrote the same money down in two places: rent or donations must not also be entered under Income Records.

If a super admin hides the Shop, Donations or Income page, Home leaves that part out and says so in the label.

## Before

The first version of the site counted donations of this month and shop rent of the month before, and left Income Records out on purpose. The Income page called it "(Shop + Donations)". Older printed reports can therefore show a lower total for the same month. No stored record was changed.
