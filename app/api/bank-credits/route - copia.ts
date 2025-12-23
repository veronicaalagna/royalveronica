import { NextResponse } from "next/server";
import prisma from "@/lib/prisma"; // ajustá el path si usás otro

// GET /api/bank-credits?orderId=...
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId") || undefined;

    const credits = await prisma.bankCredit.findMany({
      where: orderId ? { orderId } : undefined,
      orderBy: { createdAt: "desc" },
    });

    // devolvemos en PESOS (amount guardado como entero de pesos)
    return NextResponse.json(credits, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error al listar acreditaciones" }, { status: 500 });
  }
}

// POST /api/bank-credits  { orderId, amount, note? }
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const orderId = String(body.orderId || "");
    const amount = Number(body.amount);
    const note = body.note ? String(body.note) : null;

    if (!orderId) {
      return NextResponse.json({ error: "Falta orderId" }, { status: 400 });
    }
    if (!Number.isFinite(amount)) {
      return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
    }

    // opcional: validar que la orden exista y sea CARD
    const order = await prisma.purchaseOrder.findUnique({ where: { id: orderId } });
    if (!order) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }

    const created = await prisma.bankCredit.create({
      data: { orderId, amount: Math.round(amount), note },
      select: { id: true, orderId: true, amount: true, note: true, createdAt: true },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "No se pudo crear la acreditación" }, { status: 500 });
  }
}
