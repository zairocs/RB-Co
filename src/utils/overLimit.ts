// OfflineLedger — Which payments went over the agreed total
interface Payment {
  id: string;
  amount: number;
}

/**
 * Goes through payments oldest first and works out how much of each one is above the total.
 * Only payments that went over are in the result. With no total agreed, nothing can be over it.
 */
export function overLimitAmounts(
  newestFirst: readonly Payment[],
  total: number,
): Map<string, number> {
  const over = new Map<string, number>();
  if (!(total > 0)) return over;
  let paid = 0;
  for (let i = newestFirst.length - 1; i >= 0; i--) {
    const { id, amount } = newestFirst[i];
    paid += amount ?? 0;
    // In paisa, so 0.1 + 0.2 style rounding never flags a payment that fits exactly
    const excess = Math.round(Math.min(amount ?? 0, paid - total) * 100) / 100;
    if (excess > 0) over.set(id, excess);
  }
  return over;
}
