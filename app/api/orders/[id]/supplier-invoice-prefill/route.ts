// app/api/orders/[id]/supplier-invoice-prefill/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;

    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }

    const rows = (order.items || []).map((oi) => ({
      productId: oi.productId,
      name: oi.product?.name ?? "Producto",
      qty: Number(oi.qty || 1),
      unitCostCents: Math.round(Number(oi.product?.costNoVat ?? 0)), // centavos
    }));

    return NextResponse.json(rows);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}
