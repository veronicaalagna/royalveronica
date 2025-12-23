-- CreateIndex
CREATE INDEX "CommissionPayment_sellerId_idx" ON "CommissionPayment"("sellerId");

-- CreateIndex
CREATE INDEX "CommissionPayment_orderId_idx" ON "CommissionPayment"("orderId");

-- CreateIndex
CREATE INDEX "Invoice_orderId_idx" ON "Invoice"("orderId");

-- CreateIndex
CREATE INDEX "InvoiceItem_invoiceId_idx" ON "InvoiceItem"("invoiceId");

-- CreateIndex
CREATE INDEX "InvoiceItem_productId_idx" ON "InvoiceItem"("productId");

-- CreateIndex
CREATE INDEX "PurchaseItem_orderId_idx" ON "PurchaseItem"("orderId");

-- CreateIndex
CREATE INDEX "PurchaseItem_productId_idx" ON "PurchaseItem"("productId");

-- CreateIndex
CREATE INDEX "PurchaseOrder_clientId_idx" ON "PurchaseOrder"("clientId");

-- CreateIndex
CREATE INDEX "PurchaseOrder_sellerId_idx" ON "PurchaseOrder"("sellerId");

-- CreateIndex
CREATE INDEX "PurchaseOrder_allianceId_idx" ON "PurchaseOrder"("allianceId");

-- CreateIndex
CREATE INDEX "PurchaseOrder_supplierId_idx" ON "PurchaseOrder"("supplierId");

-- CreateIndex
CREATE INDEX "PurchaseOrder_paymentMode_idx" ON "PurchaseOrder"("paymentMode");

-- CreateIndex
CREATE INDEX "SupplierPayment_supplierId_idx" ON "SupplierPayment"("supplierId");

-- CreateIndex
CREATE INDEX "SupplierPayment_orderId_idx" ON "SupplierPayment"("orderId");
