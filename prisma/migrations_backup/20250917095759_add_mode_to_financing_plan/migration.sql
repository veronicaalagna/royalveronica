-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_FinancingPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mode" TEXT NOT NULL DEFAULT 'CASH',
    "name" TEXT NOT NULL,
    "installments" INTEGER NOT NULL,
    "interestBps" INTEGER NOT NULL,
    "minDownPctBps" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_FinancingPlan" ("active", "createdAt", "id", "installments", "interestBps", "minDownPctBps", "name", "updatedAt") SELECT "active", "createdAt", "id", "installments", "interestBps", "minDownPctBps", "name", "updatedAt" FROM "FinancingPlan";
DROP TABLE "FinancingPlan";
ALTER TABLE "new_FinancingPlan" RENAME TO "FinancingPlan";
CREATE UNIQUE INDEX "FinancingPlan_mode_installments_key" ON "FinancingPlan"("mode", "installments");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
