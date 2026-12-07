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

export const asCurrency = (v: string | null | undefined): Currency => ((CURRENCIES as readonly string[]).includes(v ?? "") ? (v as Currency) : "GEL");
export const currencySymbol = (c: string | null | undefined) => SYMBOL[asCurrency(c)];
// the embedded PDF font lacks ₾ → words are used in PDFs
export const currencyWord = (c: string | null | undefined) => WORD[asCurrency(c)];
export const fmtMoney = (n: number, c: string | null | undefined) => {
  const cur = asCurrency(c);
  const num = n.toLocaleString("ka-GE");
  return cur === "GEL" ? `${num} ₾` : cur === "EUR" ? `${num} €` : `$${num}`;
};
