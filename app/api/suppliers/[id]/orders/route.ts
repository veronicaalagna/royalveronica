import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// Helpers
const money = (n: number | null | undefined) => (Number.isFinite(Number(n)) ? Number(n) : 0);

function supplierInvoiceGross(inv: any): number {
  const vatPct = money(inv.vatPct) / 100;
  if (inv.kind === "PROD") {
    const base = inv.items?.reduce(
      (a: number, it: any) => a + money(it.qty) * money(it.unitCostCents),
      0
    ) ?? 0;
    return Math.round(base * (1 + vatPct));
  }
  if (inv.kind === "SERVICE") {
    const base = money(inv.amountNet);
    return Math.round(base * (1 + vatPct));
  }
  // JV: sin IVA
  return money(inv.amountNet);
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const supplierId = params.id;

    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
      select: {
        id: true,
        name: true,
        cuit: true,
        bankName: true,
        bankAccount: true,
        // Órdenes del proveedor con todo lo necesario
        orders: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            code: true,
            createdAt: true,
            paymentMode: true,
            discount: true,
            downPayment: true,
            coinpayAdvance: true,
            client: { select: { id: true, fullName: true } },
            items: { select: { qty: true, unitPrice: true } },

            // Depósitos al proveedor asociados a la orden
            SupplierPayment: {
              select: { id: true, amount: true, note: true, createdAt: true },
              orderBy: { createdAt: "desc" },
            },

            // Facturas del proveedor asociadas a la orden
            supplierInvoices: {
              select: {
                id: true,
                kind: true,
                docType: true,
                pos: true,
                number: true,
                date: true,
                vatPct: true,
                amountNet: true,
                items: {
                  select: { id: true, qty: true, unitCostCents: true, productId: true },
                },
                createdAt: true,
              },
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
    }

    // Mapear órdenes con totales
    const orders = supplier.orders.map((o) => {
      const subtotal = o.items.reduce(
        (a, it) => a + money(it.qty) * money(it.unitPrice),
        0
      );

      // Facturas proveedor (monto bruto IVA incluido)
      const invoices = o.supplierInvoices.map((inv) => ({
        ...inv,
        totalGross: supplierInvoiceGross(inv),
      }));
      const totalInvoices = invoices.reduce((a, i) => a + money(i.totalGross), 0);

      // Depósitos (ARS enteros, ya sin dividir por 100)
      const deposits = o.SupplierPayment ?? [];
      const totalDeposits = deposits.reduce((a, d) => a + money(d.amount), 0);

      // Anticipos para el proveedor:
      //  - CoinpayAdvance siempre cuenta
      //  - Si paymentMode === BANK_FIN, también el monto financiado al proveedor
      const baseNet = subtotal - money(o.discount) - money(o.downPayment) - money(o.coinpayAdvance);
      const financedToSupplier = o.paymentMode === "BANK_FIN" ? Math.max(baseNet, 0) : 0;
      const advances = money(o.coinpayAdvance) + financedToSupplier;

      // Saldo del proveedor: facturas - (depósitos + anticipos)
      const supplierBalance = totalInvoices - (totalDeposits + advances);

      return {
        id: o.id,
        code: o.code,
        createdAt: o.createdAt,
        paymentMode: o.paymentMode,
        client: o.client,
        totals: {
          subtotal,
          discount: money(o.discount),
          downPayment: money(o.downPayment),
          coinpayAdvance: money(o.coinpayAdvance),
          totalInvoices,
          totalDeposits,
          advances, // coinpay + (si BANK_FIN, financiado)
          supplierBalance,
        },
        invoices,
        deposits,
      };
    });

    // Saldo total del proveedor (puede ser negativo)
    const supplierBalanceTotal = orders.reduce((a, o) => a + o.totals.supplierBalance, 0);

    return NextResponse.json({
      supplier: {
        id: supplier.id,
        name: supplier.name,
        cuit: supplier.cuit,
        bankName: supplier.bankName,
        bankAccount: supplier.bankAccount,
        balance: supplierBalanceTotal,
      },
      orders,
    });
  } catch (err: any) {
    console.error("GET /api/suppliers/[id]/orders fatal:", err);
    return NextResponse.json(
      { error: "No se pudieron leer las órdenes del proveedor" },
      { status: 500 }
    );
  }
}
