import "server-only";
import { db } from "@/server/db";
import { ADMIN_LOW_STOCK_THRESHOLD } from "@/lib/inventory";
import { listOrders } from "./order.service";
import type { DashboardStats } from "@/types/dto";

export async function getDashboardStats(): Promise<DashboardStats> {
  const activeVariant = { isActive: true, product: { isDeleted: false } } as const;
  const [totalProducts, publishedProducts, lowStockVariants, outOfStockVariants, byStatus, recent] = await Promise.all([
    db.product.count({ where: { isDeleted: false } }),
    db.product.count({ where: { isDeleted: false, isPublished: true } }),
    db.productVariant.count({ where: { ...activeVariant, stockQuantity: { gt: 0, lte: ADMIN_LOW_STOCK_THRESHOLD } } }),
    db.productVariant.count({ where: { ...activeVariant, stockQuantity: { lte: 0 } } }),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
    listOrders({ page: 1, pageSize: 6, sort: "createdAt_desc", q: undefined }),
  ]);
  const count = (s: string) => byStatus.find((b) => b.status === s)?._count._all ?? 0;
  return {
    totalProducts,
    publishedProducts,
    lowStockVariants,
    outOfStockVariants,
    pendingOrders: count("PENDING_APPROVAL"),
    inProgressOrders: count("IN_PROGRESS"),
    onTheWayOrders: count("ON_THE_WAY"),
    completedOrders: count("DONE"),
    recentOrders: recent.items,
  };
}
