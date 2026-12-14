/** Customers see "Only N left!" when the selected variant has this many or fewer in stock. */
export const CUSTOMER_LOW_STOCK_THRESHOLD = 2;
/** Admin dashboards flag variants at or below this quantity as low stock. */
export const ADMIN_LOW_STOCK_THRESHOLD = 3;
/** Maximum quantity of one variant per order line (also caps the stock figure shown to customers). */
export const MAX_LINE_QUANTITY = 10;

export type StockLevel = "out" | "low" | "ok";
export function stockLevel(qty: number): StockLevel {
  if (qty <= 0) return "out";
  if (qty <= ADMIN_LOW_STOCK_THRESHOLD) return "low";
  return "ok";
}
