/** Centralized React Query keys. Invalidate by prefix (e.g. queryKeys.admin.orders.all). */
export const queryKeys = {
  cart: {
    validation: (lines: { variantId: string; quantity: number }[]) => ["cart", "validation", lines] as const,
  },
  admin: {
    me: ["admin", "me"] as const,
    dashboard: ["admin", "dashboard"] as const,
    attributes: ["admin", "attributes"] as const,
    products: {
      all: ["admin", "products"] as const,
      list: (params: object) => ["admin", "products", "list", params] as const,
      detail: (id: string) => ["admin", "products", "detail", id] as const,
    },
    inventory: {
      all: ["admin", "inventory"] as const,
      list: (params: object) => ["admin", "inventory", "list", params] as const,
    },
    sales: {
      all: ["admin", "sales"] as const,
      list: (params: object) => ["admin", "sales", "list", params] as const,
    },
    orders: {
      all: ["admin", "orders"] as const,
      list: (params: object) => ["admin", "orders", "list", params] as const,
      detail: (id: string) => ["admin", "orders", "detail", id] as const,
    },
  },
};
