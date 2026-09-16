-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "waId" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "optIn" BOOLEAN NOT NULL DEFAULT false,
    "consentStatus" TEXT NOT NULL DEFAULT 'none',
    "optInSource" TEXT,
    "optInAt" DATETIME,
    "shopifyCustomerId" TEXT,
    "ordersCount" INTEGER NOT NULL DEFAULT 0,
    "totalSpendCents" INTEGER NOT NULL DEFAULT 0,
    "tags" JSONB,
    "lastMessageAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Contact" ("createdAt", "email", "id", "lastMessageAt", "name", "optIn", "optInAt", "optInSource", "ordersCount", "phone", "shop", "shopifyCustomerId", "tags", "totalSpendCents", "updatedAt", "waId") SELECT "createdAt", "email", "id", "lastMessageAt", "name", "optIn", "optInAt", "optInSource", "ordersCount", "phone", "shop", "shopifyCustomerId", "tags", "totalSpendCents", "updatedAt", "waId" FROM "Contact";
DROP TABLE "Contact";
ALTER TABLE "new_Contact" RENAME TO "Contact";
CREATE INDEX "Contact_shop_idx" ON "Contact"("shop");
CREATE INDEX "Contact_shop_optIn_idx" ON "Contact"("shop", "optIn");
CREATE INDEX "Contact_shop_consentStatus_idx" ON "Contact"("shop", "consentStatus");
CREATE UNIQUE INDEX "Contact_shop_waId_key" ON "Contact"("shop", "waId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
