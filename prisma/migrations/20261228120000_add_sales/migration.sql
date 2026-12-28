-- CreateEnum
CREATE TYPE "SaleScope" AS ENUM ('PRODUCT', 'CATEGORY');

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "originalUnitPrice" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "Sale" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "scope" "SaleScope" NOT NULL,
    "productId" TEXT,
    "categoryId" TEXT,
    "percentOff" INTEGER NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Sale_productId_startsAt_idx" ON "Sale"("productId", "startsAt");

-- CreateIndex
CREATE INDEX "Sale_categoryId_startsAt_idx" ON "Sale"("categoryId", "startsAt");

-- CreateIndex
CREATE INDEX "Sale_endsAt_idx" ON "Sale"("endsAt");

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integrity rules Prisma can't express: exactly one target matching the scope, a sane percentage, and a forward date range.
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_target_check" CHECK (
  ("scope" = 'PRODUCT' AND "productId" IS NOT NULL AND "categoryId" IS NULL) OR
  ("scope" = 'CATEGORY' AND "categoryId" IS NOT NULL AND "productId" IS NULL)
);
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_percentOff_check" CHECK ("percentOff" BETWEEN 1 AND 90);
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_dates_check" CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt");
