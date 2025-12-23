-- Asegurate que exista un distribuidor llamado 'adrian'
-- Si no existe, crealo desde tu app o inserta desde Prisma/app (no desde SQL puro).

-- Todas estas asignaciones ponen el distributorId faltante
-- usando el ID del distribuidor llamado 'adrian'
UPDATE "Client"              SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "Supplier"            SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "Seller"              SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "Alliance"            SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "Product"             SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "Bank"                SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "BankAccount"         SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "FinancingPlan"       SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "PurchaseOrder"       SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "PurchaseItem"        SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "Invoice"             SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "InvoiceItem"         SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "CommissionPayment"   SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "OrderPayment"        SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "SupplierPayment"     SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "SupplierInvoice"     SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "SupplierInvoiceItem" SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "BankReceivable"      SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
UPDATE "BankSettlement"      SET "distributorId" = (SELECT "id" FROM "Distributor" WHERE "name"='adrian' LIMIT 1) WHERE "distributorId" IS NULL;
