-- CreateTable
CREATE TABLE "Checkout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "checkoutId" TEXT NOT NULL,
    "customerName" TEXT,
    "phone" TEXT,
    "waId" TEXT,
    "email" TEXT,
    "lineItems" JSONB,
    "totalCents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT,
    "abandonedAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "recoveredAt" DATETIME,
    "recoveredOrderId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ShopOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderNumber" TEXT,
    "customerName" TEXT,
    "phone" TEXT,
    "waId" TEXT,
    "email" TEXT,
    "lineItems" JSONB,
    "totalCents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT,
    "financialStatus" TEXT,
    "fulfillmentStatus" TEXT,
    "isCod" BOOLEAN NOT NULL DEFAULT false,
    "codStatus" TEXT NOT NULL DEFAULT 'none',
    "checkoutId" TEXT,
    "processedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "Checkout_shop_status_idx" ON "Checkout"("shop", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Checkout_shop_checkoutId_key" ON "Checkout"("shop", "checkoutId");

-- CreateIndex
CREATE INDEX "ShopOrder_shop_idx" ON "ShopOrder"("shop");

-- CreateIndex
CREATE INDEX "ShopOrder_shop_isCod_idx" ON "ShopOrder"("shop", "isCod");

-- CreateIndex
CREATE UNIQUE INDEX "ShopOrder_shop_orderId_key" ON "ShopOrder"("shop", "orderId");
