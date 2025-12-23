-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CommissionPayment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sellerId" TEXT,
    "allianceId" TEXT,
    "orderId" TEXT,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommissionPayment_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CommissionPayment_allianceId_fkey" FOREIGN KEY ("allianceId") REFERENCES "Alliance" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CommissionPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PurchaseOrder" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_CommissionPayment" ("amount", "createdAt", "id", "note", "orderId", "sellerId") SELECT "amount", "createdAt", "id", "note", "orderId", "sellerId" FROM "CommissionPayment";
DROP TABLE "CommissionPayment";
ALTER TABLE "new_CommissionPayment" RENAME TO "CommissionPayment";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
