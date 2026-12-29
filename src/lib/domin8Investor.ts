// The investor form on domin8ai.modevz.ca: its choices, shared by the page and
// the route that emails each submission (src/app/api/domin8/investor/route.ts).
export type InvestorOption = { value: string; label: string };

export const INVESTMENT_RANGES: InvestorOption[] = [
  { value: "10k-25k", label: "$10,000 - $25,000" },
  { value: "25k-50k", label: "$25,000 - $50,000" },
  { value: "50k-100k", label: "$50,000 - $100,000" },
  { value: "100k-250k", label: "$100,000 - $250,000" },
  { value: "250k+", label: "$250,000+" },
];

export const PAYMENT_METHODS: InvestorOption[] = [
  { value: "credit-monthly", label: "Credit Card Monthly (5% fee)" },
  { value: "bank-transfer", label: "Bank Transfer (3% fee)" },
  { value: "cryptocurrency", label: "Cryptocurrency (0% fee)" },
];

export const ACCREDITATION: InvestorOption[] = [
  { value: "accredited", label: "Accredited Investor" },
  { value: "qualified-purchaser", label: "Qualified Purchaser" },
  { value: "institutional", label: "Institutional Investor" },
  { value: "family-office", label: "Family Office" },
];

export const INVESTOR_INBOX = "josh@modevz.ca";
