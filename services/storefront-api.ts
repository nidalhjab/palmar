import { http, request } from "@/lib/http";
import type { CartValidationLine } from "@/types/dto";
import type { CreateOrderInput } from "@/schemas/order";

export const storefrontApi = {
  validateCart: (items: { variantId: string; quantity: number }[]) => request<CartValidationLine[]>(http.post("/cart/validate", { items })),
  submitOrder: (input: CreateOrderInput) => request<{ orderNumber: string; duplicate: boolean }>(http.post("/orders", input)),
};
