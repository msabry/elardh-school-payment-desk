export type ChildShare = { kidId: string; amount: number };

/** Allocate whole piastres, leaving any rounding remainder on the first children. */
export function equalShares(total: number, count = 2): number[] {
  if (!Number.isFinite(total) || total < 0 || !Number.isInteger(count) || count < 2) return [];
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / count);
  return Array.from({ length: count }, (_, i) => (base + Number(i < cents % count)) / 100);
}

export function splitError(total: number, shares: ChildShare[]): string | null {
  if (shares.length < 2) return "اختر طفلين على الأقل";
  if (shares.some((s) => !s.kidId)) return "اختر طفلاً لكل حصة";
  if (new Set(shares.map((s) => s.kidId)).size !== shares.length) return "لا يمكن اختيار نفس الطفل مرتين";
  if (!Number.isFinite(total) || total <= 0 || shares.some((s) => !Number.isFinite(s.amount) || s.amount <= 0 || Math.abs(s.amount * 100 - Math.round(s.amount * 100)) > 0.000001)) return "أدخل مبلغاً صحيحاً لكل طفل";
  if (Math.abs(total * 100 - Math.round(total * 100)) > 0.000001 || shares.reduce((sum, s) => sum + Math.round(s.amount * 100), 0) !== Math.round(total * 100)) return "مجموع حصص الأطفال يجب أن يساوي المبلغ المحصل";
  return null;
}