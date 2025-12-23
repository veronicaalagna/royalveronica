import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const order = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!order) return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });

    if (order.paymentMode === "CARD" || order.paymentMode === "BANK_FIN") {
      return NextResponse.json(
        { error: "Los pagos de esta orden se registran vía Bancos/Empresa (no en la orden)." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const amount = Number(body?.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Importe inválido" }, { status: 400 });
    }

    const created = await prisma.orderPayment.create({
      data: { orderId: id, amount, note: String(body?.note || "") },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error" }, { status: 500 });
  }
}
