import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// GET /api/sellers/:id
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;

    const seller = await prisma.seller.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        commissionBps: true,
        createdAt: true,
        updatedAt: true,
        // Órdenes del vendedor
        PurchaseOrder: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            code: true,
            createdAt: true,
            discount: true,
            items: { select: { qty: true, unitPrice: true } },
            client: { select: { id: true, fullName: true } },
          },
        },
      },
    });

    if (!seller) {
      return NextResponse.json(
        { ok: false, error: "Vendedor no encontrado" },
        { status: 404 }
      );
    }

    const bps = Number(seller.commissionBps || 0);

    const orders = (seller.PurchaseOrder || []).map((o) => {
      const subtotal = (o.items || []).reduce(
        (a, it) => a + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0),
        0
      );
      const discount = Number(o.discount || 0);
      const base = Math.max(0, subtotal - discount);
      const commission = Math.round((base * bps) / 10000);

      return {
        id: o.id,
        code: o.code,
        createdAt: o.createdAt,
        client: o.client ? { id: o.client.id, name: o.client.fullName } : null,
        subtotal,
        discount,
        base,
        commission,
      };
    });

    const totalAccrued = orders.reduce((a, o) => a + o.commission, 0);

    const payments = await prisma.commissionPayment.findMany({
      where: { sellerId: id },
      orderBy: { createdAt: "desc" },
      select: { id: true, amount: true, note: true, createdAt: true, orderId: true },
    });
    const paid = payments.reduce((a, p) => a + Number(p.amount || 0), 0);

    const balance = totalAccrued - paid;

    return NextResponse.json({
      ok: true,
      seller: {
        id: seller.id,
        name: seller.fullName,
        commissionBps: bps,
        createdAt: seller.createdAt,
        updatedAt: seller.updatedAt,
      },
      totals: {
        accrued: totalAccrued,
        paid,
        balance, // puede ser negativo
      },
      orders,
      payments,
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Error en vendedor" },
      { status: 500 }
    );
  }
}
