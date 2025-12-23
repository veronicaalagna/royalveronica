import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const bpsToPct = (bps: number | null | undefined) => (Number(bps || 0) / 100);
// Formula: subtotal - descuento - anticipo - coinpay
const calcOrderCommission = (
  subtotal: number,
  discount: number,
  downPayment: number,
  coinpayAdvance: number,
  commissionBps: number
) => {
  const base = Math.max(
    0,
    Number(subtotal || 0) - Number(discount || 0)
  );
  return Math.round(base * (Number(commissionBps || 0) / 10000));
};

// GET /api/commissions?sellerId=...
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const sellerId = searchParams.get("sellerId");
  if (!sellerId) return NextResponse.json({ error: "sellerId requerido" }, { status: 400 });

  const seller = await prisma.seller.findUnique({ where: { id: sellerId } });
  if (!seller) return NextResponse.json({ error: "Vendedor no encontrado" }, { status: 404 });

  // Ordenes del vendedor
  const orders = await prisma.purchaseOrder.findMany({
    where: { sellerId: seller.id },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });

  // Pagos (con info de orden)
  const paymentRows = await prisma.commissionPayment.findMany({
    where: { sellerId: seller.id },
    orderBy: { createdAt: "desc" },
    include: { order: { select: { id: true, code: true } } },
  });

  // Acumular pagos por orden
  const paidByOrder = new Map<string, number>();
  let totalPaid = 0;
  for (const p of paymentRows) {
    totalPaid += p.amount;
    if (p.orderId) paidByOrder.set(p.orderId, (paidByOrder.get(p.orderId) || 0) + p.amount);
  }

  // Detalle por orden
  const orderRows = orders.map((o) => {
    const subtotal = o.items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
    const due = calcOrderCommission(subtotal, o.discount, o.downPayment, o.coinpayAdvance, seller.commissionBps);
    const paid = paidByOrder.get(o.id) || 0;
    const outstanding = Math.max(0, due - paid);
    return {
      orderId: o.id,
      code: o.code,
      createdAt: o.createdAt,
      subtotal,
      discount: o.discount,
      downPayment: o.downPayment,
      coinpayAdvance: o.coinpayAdvance,
      commissionDue: due,
      paid,
      outstanding,
    };
  });

  const totalDue = orderRows.reduce((a, r) => a + r.commissionDue, 0);
  const totalOutstanding = Math.max(0, totalDue - totalPaid);

  const payments = paymentRows.map(p => ({
    id: p.id,
    orderId: p.orderId,
    orderCode: p.order?.code ?? null,
    amount: p.amount,
    note: p.note,
    createdAt: p.createdAt,
  }));

  return NextResponse.json({
    seller: { id: seller.id, name: seller.fullName, pct: bpsToPct(seller.commissionBps) },
    totals: { due: totalDue, paid: totalPaid, outstanding: totalOutstanding },
    orders: orderRows,
    payments,
  });
}

// POST /api/commissions  { sellerId, orderId?, amount, note? }
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const sellerId = String(b.sellerId || "");
  const amount = Number(b.amount);
  const orderId = b.orderId ? String(b.orderId) : null;
  const note = b.note ? String(b.note) : null;

  if (!sellerId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "sellerId y amount (>0) requeridos" }, { status: 400 });
  }

  // Validaciones
  const seller = await prisma.seller.findUnique({ where: { id: sellerId } });
  if (!seller) return NextResponse.json({ error: "Vendedor no encontrado" }, { status: 404 });
  if (orderId) {
    const ord = await prisma.purchaseOrder.findUnique({ where: { id: orderId } });
    if (!ord) return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    if (ord.sellerId !== sellerId) {
      return NextResponse.json({ error: "La orden no pertenece a este vendedor" }, { status: 400 });
    }
  }

  const payment = await prisma.commissionPayment.create({
    data: { sellerId, orderId, amount, note },
  });

  return NextResponse.json({ ok: true, payment }, { status: 201 });
}

// DELETE /api/commissions?id=PAYMENT_ID
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id de pago requerido" }, { status: 400 });

  try {
    await prisma.commissionPayment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e?.code === "P2025") {
      return NextResponse.json({ error: "Pago no encontrado o ya eliminado" }, { status: 404 });
    }
    return NextResponse.json({ error: "No se pudo anular el pago" }, { status: 500 });
  }
}