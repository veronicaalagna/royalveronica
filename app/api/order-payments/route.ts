import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const orderId = String(b.orderId || "");
    const amount = Number(b.amount || 0);

    if (!orderId) return NextResponse.json({ error: "orderId requerido" }, { status: 400 });
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Monto inválido" }, { status: 400 });

    const created = await prisma.orderPayment.create({
      data: {
        order: { connect: { id: orderId } },
        amount: Math.round(amount), // SIN centavos (entero)
        // Si tu modelo tiene campos opcionales como 'method' o 'note', podés agregarlos acá:
        // method: b.method ?? null,
        // note: b.note ?? null,
      }
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err:any) {
    console.error("order-payments.POST error:", err);
    return NextResponse.json({ error: "Error creando pago" }, { status: 500 });
  }
}