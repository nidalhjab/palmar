import type { OrderStatus } from "@/lib/orders/status";

export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number; totalPages: number };

// ───────────── Catalog (public) ─────────────

export type ColorDTO = { id: string; nameEn: string; nameAr: string; hexCode: string };
export type SizeDTO = { id: string; name: string; sortOrder: number };
export type CategoryDTO = { id: string; slug: string; nameEn: string; nameAr: string; descriptionEn: string; descriptionAr: string };

export type ImageDTO = { id: string; url: string; alt: string | null; colorId: string | null; isDefault: boolean; width: number | null; height: number | null };

/** Public variant: stock is exposed only as availability, a capped max quantity and a low-stock hint. */
export type PublicVariantDTO = {
  id: string;
  colorId: string | null;
  sizeId: string | null;
  available: boolean;
  maxQuantity: number;
  lowStock: number | null;
};

export type ActiveSaleDTO = { percentOff: number; endsAt: string | null };

export type ProductCardDTO = {
  id: string;
  slug: string;
  title: string;
  titleAr: string | null;
  /** What the customer pays now (the sale price while a sale is active). */
  price: number;
  /** Regular price, set only while a sale is active (shown crossed out). */
  compareAtPrice: number | null;
  sale: ActiveSaleDTO | null;
  categorySlug: string;
  image: ImageDTO | null;
  /** Second photo, shown on hover (e.g. the flat-lay of a set). */
  hoverImage: ImageDTO | null;
  colors: ColorDTO[];
  limited: boolean;
  soldOut: boolean;
};

export type ProductDetailDTO = ProductCardDTO & {
  description: string;
  descriptionAr: string | null;
  category: CategoryDTO;
  hasColors: boolean;
  hasSizes: boolean;
  sizes: SizeDTO[];
  images: ImageDTO[];
  variants: PublicVariantDTO[];
};

export type CartValidationLine = {
  variantId: string;
  status: "ok" | "insufficient" | "out_of_stock" | "unavailable";
  requested: number;
  available: number;
  unitPrice: number | null;
  /** Regular price when the line is on sale. */
  compareAtPrice?: number | null;
  lowStock?: number | null;
};

// ───────────── Admin ─────────────

export type AdminMe = { id: string; username: string; mustChangePassword: boolean };

export type AdminProductListItem = {
  id: string;
  title: string;
  slug: string;
  category: { id: string; nameEn: string; nameAr: string };
  price: number;
  /** Active sale, if any: percentage and the resulting price. */
  sale: { percentOff: number; price: number } | null;
  isPublished: boolean;
  isFeatured: boolean;
  image: string | null;
  variantCount: number;
  totalStock: number;
  lowStockCount: number;
  outOfStockCount: number;
  updatedAt: string;
};

export type AdminVariantDTO = {
  id: string;
  colorId: string | null;
  sizeId: string | null;
  sku: string;
  stockQuantity: number;
};

export type AdminImageDTO = {
  id: string;
  imageUrl: string;
  storageKey: string | null;
  width: number | null;
  height: number | null;
  altText: string | null;
  colorId: string | null;
  isDefault: boolean;
  sortOrder: number;
};

export type AdminProductDetail = {
  id: string;
  title: string;
  titleAr: string;
  slug: string;
  description: string;
  descriptionAr: string;
  categoryId: string;
  price: number;
  isPublished: boolean;
  isFeatured: boolean;
  hasColors: boolean;
  hasSizes: boolean;
  variants: AdminVariantDTO[];
  images: AdminImageDTO[];
  createdAt: string;
  updatedAt: string;
};

export type InventoryRow = {
  variantId: string;
  productId: string;
  productTitle: string;
  productSlug: string;
  isPublished: boolean;
  categoryNameEn: string;
  categoryNameAr: string;
  sku: string;
  color: ColorDTO | null;
  size: string | null;
  stockQuantity: number;
  image: string | null;
};

export type AdminOrderSummary = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  subtotal: number;
  status: OrderStatus;
  itemCount: number;
  createdAt: string;
};

export type AdminOrderDetail = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  subtotal: number;
  status: OrderStatus;
  inventoryDeducted: boolean;
  locale: string;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string;
    productId: string | null;
    variantId: string | null;
    title: string;
    image: string | null;
    color: string | null;
    colorHex: string | null;
    size: string | null;
    sku: string;
    quantity: number;
    unitPrice: number;
    /** Regular price when the item was bought on sale. */
    originalUnitPrice: number | null;
    lineTotal: number;
  }[];
  history: {
    id: string;
    previousStatus: OrderStatus | null;
    newStatus: OrderStatus;
    admin: string | null;
    note: string | null;
    createdAt: string;
  }[];
};

export type DashboardStats = {
  totalProducts: number;
  publishedProducts: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  pendingOrders: number;
  inProgressOrders: number;
  onTheWayOrders: number;
  completedOrders: number;
  recentOrders: AdminOrderSummary[];
};

export type SaleStatus = "scheduled" | "active" | "ended";

export type AdminSaleDTO = {
  id: string;
  name: string | null;
  scope: "PRODUCT" | "CATEGORY";
  percentOff: number;
  startsAt: string;
  endsAt: string | null;
  /** Inclusive calendar days in the store timezone, for editing. */
  startDate: string;
  endDate: string | null;
  status: SaleStatus;
  target: {
    id: string;
    nameEn: string;
    nameAr: string | null;
    image: string | null;
    /** Product sales: the regular price. */
    price: number | null;
    /** Category sales: number of visible products covered. */
    productCount: number | null;
  };
  createdAt: string;
};

export type SaleCounts = Record<SaleStatus | "all", number>;

export type UploadedImage = { imageUrl: string; storageKey: string; width: number; height: number };
