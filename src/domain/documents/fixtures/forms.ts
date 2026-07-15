export const W2_TEXT = `
Form W-2 Wage and Tax Statement 2025
c Employer's name: Analytical Engines LLC
e Employee's name: Ada Lovelace
1 Wages, tips, other compensation: $75,000.25
2 Federal income tax withheld: $8,000.10
`;

export const INTEREST_1099_TEXT = `
Form 1099-INT Interest Income 2025
PAYER'S name: Calm Bank
RECIPIENT'S name: Ada Lovelace
1 Interest income: $1,234.56
4 Federal income tax withheld: $125.40
`;

export const INTEREST_STATEMENT_TEXT = `
Annual Interest Statement
Tax year: 2025
Financial institution: Quiet Credit Union
Account holder: Ada Lovelace
Taxable interest: 987.6
Federal income tax withheld: 0.00
`;

export const PAYSLIP_TEXT = `
Earnings Statement - Pay Stub
Employer name: Analytical Engines LLC
Employee name: Ada Lovelace
Pay period ending: 12/31/2025
YTD Gross Pay: $74,250.55
YTD Federal Income Tax Withheld: $7,990.05
Net Pay: $2,100.00
`;

export const MALFORMED_W2_TEXT = `
Form W-2 Wage and Tax Statement 2025
Employer name: Acme LLC
Employee name: Ada Lovelace
Box 1: ($1,234.56)
Box 2: $12.345
`;

export const MISSING_W2_FIELDS_TEXT = `
Form W-2 Wage and Tax Statement 2025
Employer name: Acme LLC
Employee name: Ada Lovelace
`;

export const UNKNOWN_TEXT = `
Thank you for choosing Calm Bank. This general notice has no tax values.
`;
