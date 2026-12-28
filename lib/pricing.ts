/**
 * Sale pricing rules, shared by the server (authoritative) and the client (display only).
 * All arithmetic is done in integer cents so the storefront, cart and checkout always agree.
 */

export const MIN_PERCENT_OFF = 1;
export const MAX_PERCENT_OFF = 90;

export type SaleStatus = "scheduled" | "active" | "ended";

/** Price after a whole-percent discount, rounded half-up to the cent. */
export function applyPercentOff(price: number, percentOff: number): number {
  const cents = Math.round(price * 100);
  return Math.round((cents * (100 - percentOff)) / 100) / 100;
}

export function saleStatus(sale: { startsAt: Date | string; endsAt: Date | string | null }, now = new Date()): SaleStatus {
  if (new Date(sale.startsAt) > now) return "scheduled";
  if (sale.endsAt && new Date(sale.endsAt) <= now) return "ended";
  return "active";
}

/**
 * Picks the sale a customer gets when several cover the same product: the largest discount wins;
 * on a tie, the one that lasts longer (open-ended beats dated).
 */
export function bestSale<S extends { percentOff: number; endsAt: Date | null }>(sales: S[]): S | null {
  let best: S | null = null;
  for (const s of sales) {
    if (
      !best ||
      s.percentOff > best.percentOff ||
      (s.percentOff === best.percentOff && (s.endsAt === null || (best.endsAt !== null && s.endsAt > best.endsAt)))
    ) {
      best = s;
    }
  }
  return best;
}
