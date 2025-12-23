// /lib/accounting.ts
import prisma from "@/lib/prisma";

/**
 * Calcula el total bruto (IVA incluido) de las facturas de proveedor.
 * - Si hay amountNet usa ese neto y aplica vatPct (o 0).
 * - Si NO hay amountNet, suma items (qty * unitCostCents) y aplica vatPct.
 */
export async function getSupplierInvoicesGrossCents(supplierId: string): Promise<number> {
  const invoices = await prisma.supplierInvoice.findMany({
    where: { supplierId },
    include: { items: true },
  });

  let total = 0;

  for (const inv of invoices) {
    const vatPct = inv.vatPct ?? 0;

    let net = inv.amountNet ?? null;
    if (net == null) {
      // calcular desde items
      let sumItems = 0;
      for (const it of inv.items) {
        sumItems += (it.qty || 0) * (it.unitCostCents || 0);
      }
      net = sumItems;
    }

    const gross = Math.round(net * (1 + vatPct / 100));
    total += gross;
  }

  return total;
}

/**
 * Suma todos los pagos hechos al proveedor (tabla SupplierPayment).
 */
export async function getSupplierPaymentsCents(supplierId: string): Promise<number> {
  const payments = await prisma.supplierPayment.aggregate({
    where: { supplierId },
    _sum: { amount: true },
  });
  return payments._sum.amount ?? 0;
}

/**
 * Suma todos los Coinpay (adelantos) de órdenes que tengan este proveedor.
 * Esto se toma como "ya adelantado al proveedor".
 */
export async function getCoinpayAdvancesCents(supplierId: string): Promise<number> {
  const orders = await prisma.purchaseOrder.findMany({
    where: { supplierId, coinpayAdvance: { gt: 0 } },
    select: { coinpayAdvance: true },
  });
  return orders.reduce((acc, o) => acc + (o.coinpayAdvance || 0), 0);
}

/**
 * Saldo del proveedor = Facturas (bruto) - (Pagos + Coinpay)
 */
export async function getSupplierBalanceCents(supplierId: string): Promise<number> {
  const [gross, pay, coinpay] = await Promise.all([
    getSupplierInvoicesGrossCents(supplierId),
    getSupplierPaymentsCents(supplierId),
    getCoinpayAdvancesCents(supplierId),
  ]);
  return gross - (pay + coinpay);
}

/**
 * Upsert automático del pago por Coinpay para una orden dada.
 * Garantiza UN SOLO registro SupplierPayment con nota `[AUTO] Coinpay OC-<code>`.
 */
export async function upsertCoinpaySupplierPayment(orderId: string) {
  const order = await prisma.purchaseOrder.findUnique({
    where: { id: orderId },
    select: { id: true, code: true, supplierId: true, coinpayAdvance: true },
  });
  if (!order?.supplierId) return;

  const note = `[AUTO] Coinpay ${order.code}`;
  const existing = await prisma.supplierPayment.findFirst({
    where: { orderId: order.id, supplierId: order.supplierId, note },
  });

  const amount = Math.max(0, order.coinpayAdvance || 0);

  if (existing) {
    // Si cambió el monto de coinpay, actualizamos
    if (existing.amount !== amount) {
      await prisma.supplierPayment.update({
        where: { id: existing.id },
        data: { amount },
      });
    }
  } else if (amount > 0) {
    await prisma.supplierPayment.create({
      data: {
        supplierId: order.supplierId,
        orderId: order.id,
        amount,
        note,
      },
    });
  }
}
