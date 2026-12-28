import { http, request } from "@/lib/http";
import type { OrderAction } from "@/lib/orders/status";
import type { ProductInput } from "@/schemas/product";
import type { SaleInput } from "@/schemas/sale";
import type {
  AdminMe,
  AdminOrderDetail,
  AdminOrderSummary,
  AdminProductDetail,
  AdminProductListItem,
  AdminSaleDTO,
  CategoryDTO,
  ColorDTO,
  DashboardStats,
  InventoryRow,
  Paginated,
  SaleCounts,
  SizeDTO,
  UploadedImage,
} from "@/types/dto";

const clean = (params: object) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== null));

export const adminApi = {
  login: (body: { username: string; password: string }) => request<{ admin: AdminMe }>(http.post("/admin/auth/login", body)),
  logout: () => request<null>(http.post("/admin/auth/logout")),
  me: () => request<AdminMe>(http.get("/admin/auth/me")),
  changePassword: (body: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    request<{ mustChangePassword: false }>(http.post("/admin/auth/change-password", body)),

  dashboard: () => request<DashboardStats>(http.get("/admin/dashboard")),
  attributes: () => request<{ categories: CategoryDTO[]; colors: ColorDTO[]; sizes: SizeDTO[] }>(http.get("/admin/attributes")),
  createColor: (body: { nameEn: string; nameAr: string; hexCode: string }) => request<ColorDTO>(http.post("/admin/colors", body)),
  createSize: (body: { name: string }) => request<SizeDTO>(http.post("/admin/sizes", body)),

  products: (params: { q?: string; categoryId?: string; status?: string; page?: number; pageSize?: number }) =>
    request<Paginated<AdminProductListItem>>(http.get("/admin/products", { params: clean(params) })),
  product: (id: string) => request<AdminProductDetail>(http.get(`/admin/products/${id}`)),
  createProduct: (body: ProductInput) => request<{ id: string; slug: string }>(http.post("/admin/products", body)),
  updateProduct: (id: string, body: ProductInput) => request<{ id: string; slug: string }>(http.put(`/admin/products/${id}`, body)),
  setProductFlags: (id: string, flags: { isPublished?: boolean; isFeatured?: boolean }) => request(http.patch(`/admin/products/${id}`, flags)),
  archiveProduct: (id: string) => request(http.delete(`/admin/products/${id}`)),
  uploadImage: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<UploadedImage>(http.post("/admin/uploads", form, { timeout: 120_000 }));
  },

  inventory: (params: { q?: string; categoryId?: string; stock?: string; page?: number; pageSize?: number }) =>
    request<Paginated<InventoryRow>>(http.get("/admin/inventory", { params: clean(params) })),
  updateStock: (variantId: string, stockQuantity: number) =>
    request<{ id: string; stockQuantity: number }>(http.patch(`/admin/inventory/${variantId}`, { stockQuantity })),

  sales: (params: { q?: string; status?: string; page?: number; pageSize?: number }) =>
    request<Paginated<AdminSaleDTO> & { counts: SaleCounts }>(http.get("/admin/sales", { params: clean(params) })),
  createSale: (body: SaleInput) => request<AdminSaleDTO>(http.post("/admin/sales", body)),
  updateSale: (id: string, body: SaleInput) => request<AdminSaleDTO>(http.put(`/admin/sales/${id}`, body)),
  endSale: (id: string) => request<{ id: string; deleted: boolean }>(http.post(`/admin/sales/${id}/end`)),

  orders: (params: { q?: string; status?: string; from?: string; to?: string; sort?: string; page?: number; pageSize?: number }) =>
    request<Paginated<AdminOrderSummary>>(http.get("/admin/orders", { params: clean(params) })),
  order: (id: string) => request<AdminOrderDetail>(http.get(`/admin/orders/${id}`)),
  orderAction: (id: string, action: OrderAction, note?: string) =>
    request<{ orderId: string; status: string; stockChanged: boolean }>(http.post(`/admin/orders/${id}/${action}`, note ? { note } : undefined)),
};
