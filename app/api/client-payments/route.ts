import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/client-payments?orderId=...
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get("orderId");
  if (!orderId) return NextResponse.json({ error: "orderId requerido" }, { status: 400 });

  const payments = await prisma.orderPayment.findMany({
    where: { orderId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(payments);
}

// POST /api/client-payments  { orderId, amount, note? }
export async function POST(req: NextRequest) {
  const b = await req.json().catch(()=> ({}));
  const orderId = String(b.orderId || "");
  const amount = Number(b.amount);
  const note = b.note ? String(b.note) : null;

  if (!orderId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "orderId y amount (>0) requeridos" }, { status: 400 });
  }
  // validar orden
  const ord = await prisma.purchaseOrder.findUnique({ where: { id: orderId } });
  if (!ord) return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });

  const p = await prisma.orderPayment.create({ data: { orderId, amount, note } });
  return NextResponse.json({ ok:true, payment: p }, { status: 201 });
}

// DELETE /api/client-payments?id=PAYMENT_ID
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id requerido" }, { status: 400 });

  try {
    await prisma.orderPayment.delete({ where: { id } });
    return NextResponse.json({ ok:true });
  } catch (e:any) {
    return NextResponse.json({ error: "Pago no encontrado" }, { status: 404 });
  }
}