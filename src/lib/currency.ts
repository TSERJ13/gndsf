// Seminar payment currency (one per seminar).
export const CURRENCIES = ["GEL", "EUR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CURRENCY_LABEL: Record<Currency, string> = {
  GEL: "ლარი (₾)",
  EUR: "ევრო (€)",
  USD: "დოლარი ($)",
};
const SYMBOL: Record<Currency, string> = { GEL: "₾", EUR: "€", USD: "$" };
const WORD: Record<Currency, string> = { GEL: "ლარი", EUR: "ევრო", USD: "დოლარი" };

export const asCurrency = (v: string | null | undefined): Currency => ((CURRENCIES as readonly string[]).includes(v ?? "") ? (v as Currency) : "EUR");
export const currencySymbol = (c: string | null | undefined) => SYMBOL[asCurrency(c)];
// the embedded PDF font lacks ₾ → words are used in PDFs
export const currencyWord = (c: string | null | undefined) => WORD[asCurrency(c)];
export const fmtMoney = (n: number, c: string | null | undefined) => {
  const cur = asCurrency(c);
  const num = n.toLocaleString("ka-GE");
  return cur === "GEL" ? `${num} ₾` : cur === "EUR" ? `${num} €` : `$${num}`;
};

// Amounts per currency, e.g. { EUR: 120, GEL: 30 } → "120 € + 30 ₾" (word=true → for PDFs whose font lacks ₾)
export type Amounts = Record<string, number>;
export const addAmount = (a: Amounts, cur: string, n: number) => {
  a[cur] = (a[cur] ?? 0) + n;
};
export const fmtAmounts = (a: Amounts, word = false) => {
  const parts = CURRENCIES.filter((c) => (a[c] ?? 0) !== 0).map((c) => (word ? `${a[c]} ${WORD[c]}` : fmtMoney(a[c], c)));
  return parts.length ? parts.join(" + ") : word ? "0" : "0";
};
// the currency of each price group (falls back to the seminar currency)
export const groupCurrencies = (s: { currency: string; currencyReg?: string | null; currencyExam?: string | null; currencyIndividual?: string | null }) => ({
  reg: asCurrency(s.currencyReg ?? s.currency),
  exam: asCurrency(s.currencyExam ?? s.currency),
  individual: asCurrency(s.currencyIndividual ?? s.currency),
});
