export function discountedPackageQuote<T extends { total: number; deposit: number; balance: number }>(quote: T, depositRule: { type: 'fixed' | 'percentage'; amount?: number }, discount: number): T {
  if (!discount) return quote;
  const total = quote.total - discount;
  const deposit = depositRule.type === 'percentage' ? Math.min(total, Math.round(total * (depositRule.amount ?? 0) / 100)) : Math.min(total, quote.deposit);
  return { ...quote, total, deposit, balance: total - deposit };
}
