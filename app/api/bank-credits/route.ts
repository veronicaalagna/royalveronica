import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// GET /api/bank-credits?orderId=...
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId") || undefined;

    const where = orderId ? { orderId } : {};
    const rows = await prisma.bankCredit.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderId: true,
        amount: true,
        note: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(rows);
  } catch (err: any) {
    return new NextResponse(
      JSON.stringify({ error: "No se pudieron obtener las acreditaciones", detail: String(err?.message || err) }),
      { status: 500 }
    );
  }
}

// POST /api/bank-credits
// body: { orderId: string, amount: number, note?: string }
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const orderId = String(body.orderId || "");
    const amount = Number(body.amount ?? NaN); // PESOS (entero)
    const note = typeof body.note === "string" ? body.note : null;

    if (!orderId) {
      return NextResponse.json({ error: "Falta orderId" }, { status: 400 });
    }
    if (!Number.isFinite(amount)) {
      return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
    }

    // Validar que exista la orden (opcional pero útil)
    const order = await prisma.purchaseOrder.findUnique({ where: { id: orderId }, select: { id: true } });
    if (!order) {
      return NextResponse.json({ error: "Orden inexistente" }, { status: 404 });
    }

    const created = await prisma.bankCredit.create({
      data: { orderId, amount: Math.trunc(amount), note: note || undefined },
      select: { id: true, orderId: true, amount: true, note: true, createdAt: true, updatedAt: true },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    return new NextResponse(
      JSON.stringify({ error: "No se pudo crear la acreditación", detail: String(err?.message || err) }),
      { status: 500 }
    );
  }
}
