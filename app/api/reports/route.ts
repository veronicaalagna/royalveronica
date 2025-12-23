// app/api/reports/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// Helper: suma segura
const sum = (arr: number[]) => arr.reduce((a, b) => a + (Number(b) || 0), 0);

export async function GET() {
  try {
    // Traemos órdenes con lo necesario para comisiones y totales
    const orders = await prisma.purchaseOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        items: { select: { qty: true, unitPrice: true } },
        seller: { select: { id: true, fullName: true, commissionBps: true } },
        alliance: { select: { id: true, name: true, commissionBps: true } },
        invoices: {
          include: {
            items: {
              select: {
                unitCostNoVat: true,
                unitPrice: true,
                qty: true,
              },
            },
          },
        },
        payments: { select: { amount: true } },
      },
    });

    // Agregados por vendedor y alianza
    const sellersAgg: Record<
      string,
      { id: string; name: string; orders: number; baseSum: number; commission: number }
    > = {};
    const alliancesAgg: Record<
      string,
      { id: string; name: string; orders: number; baseSum: number; commission: number }
    > = {};

    // Totales generales (por si los mostrás)
    let totalSubtotal = 0;
    let totalDiscounts = 0;
    let totalNet = 0;
    let totalInvoices = 0; // total facturas cliente (si las usás)
    let totalPayments = 0;

    // Si en algún lado guardás intereses cobrados al cliente, podés acumularlos aquí.
    let totalInterests = 0;

    const rows = orders.map((o) => {
      const subtotal = sum(o.items.map((it) => (Number(it.qty) || 0) * (Number(it.unitPrice) || 0)));
      const discount = Number(o.discount || 0);
      const base = Math.max(0, subtotal - discount); // <- base de comisión
      const net = base; // acá neto = subtotal - descuento (sin otros cargos)

      // Comisiones
      const sellerBps = Number(o.seller?.commissionBps || 0);
      const allianceBps = Number(o.alliance?.commissionBps || 0);
      const sellerCommission = Math.round((base * sellerBps) / 10000);
      const allianceCommission = Math.round((base * allianceBps) / 10000);

      // Facturas del cliente (si las usás en reportes)
      const invoicesTotal = sum(
        o.invoices.flatMap((inv) => {
          // Si usás unitPrice para facturas al cliente (PRODUCTS/SERVICES/JV)
          // y/o unitCostNoVat para costo proveedor, acá solo sumamos monto cliente
          const lineTotals = inv.items.map((it) => {
            const qty = Number(it.qty || 0);
            const unitPrice = Number(it.unitPrice || 0);
            return qty * unitPrice;
          });
          return [sum(lineTotals)];
        })
      );

      const paymentsTotal = sum(o.payments.map((p) => Number(p.amount || 0)));

      // Acumulados generales
      totalSubtotal += subtotal;
      totalDiscounts += discount;
      totalNet += net;
      totalInvoices += invoicesTotal;
      totalPayments += paymentsTotal;

      // Por vendedor
      if (o.seller?.id) {
        const key = o.seller.id;
        if (!sellersAgg[key]) {
          sellersAgg[key] = {
            id: key,
            name: o.seller.fullName || "Sin nombre",
            orders: 0,
            baseSum: 0,
            commission: 0,
          };
        }
        sellersAgg[key].orders += 1;
        sellersAgg[key].baseSum += base;
        sellersAgg[key].commission += sellerCommission;
      }

      // Por alianza
      if (o.alliance?.id) {
        const key = o.alliance.id;
        if (!alliancesAgg[key]) {
          alliancesAgg[key] = {
            id: key,
            name: o.alliance.name || "Sin nombre",
            orders: 0,
            baseSum: 0,
            commission: 0,
          };
        }
        alliancesAgg[key].orders += 1;
        alliancesAgg[key].baseSum += base;
        alliancesAgg[key].commission += allianceCommission;
      }

      return {
        id: o.id,
        code: o.code,
        createdAt: o.createdAt,
        subtotal,
        discount,
        net,
        seller: o.seller ? { id: o.seller.id, name: o.seller.fullName, commissionBps: sellerBps } : null,
        alliance: o.alliance ? { id: o.alliance.id, name: o.alliance.name, commissionBps: allianceBps } : null,
        sellerCommission,
        allianceCommission,
        invoicesTotal,
        paymentsTotal,
      };
    });

    // Armamos salida
    const sellers = Object.values(sellersAgg).sort((a, b) => b.commission - a.commission);
    const alliances = Object.values(alliancesAgg).sort((a, b) => b.commission - a.commission);

    return NextResponse.json({
      ok: true,
      totals: {
        subtotal: totalSubtotal,
        discount: totalDiscounts,
        net: totalNet,
        invoicesTotal: totalInvoices,
        paymentsTotal: totalPayments,
        interests: totalInterests,
      },
      sellers,
      alliances,
      orders: rows,
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Error en reportes" }, { status: 500 });
  }
}
