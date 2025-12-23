import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/sellers/[id]/commission-payments
 * Body: { orderId: string, amount: number }  // amount en pesos (sin centavos)
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: sellerId } = await params;
    const body = await req.json();

    const orderId = String(body?.orderId || "");
    const rawAmount = Number(body?.amount ?? NaN);
    const amount = Math.round(rawAmount);

    if (!sellerId) return new NextResponse("sellerId faltante", { status: 400 });
    if (!orderId) return new NextResponse("orderId faltante", { status: 400 });
    if (!Number.isFinite(amount) || amount <= 0) {
      return new NextResponse("amount inválido", { status: 400 });
    }

    const created = await prisma.commissionPayment.create({
      data: {
        sellerId,
        orderId,
        amount, // pesos enteros, sin centavos
      },
      select: { id: true, sellerId: true, orderId: true, amount: true, createdAt: true }
    });

    return NextResponse.json(created);
  } catch (err: any) {
    console.error("commission-payments.POST error:", err);
    return new NextResponse(err?.message || "Error al guardar pago de comisión", { status: 500 });
  }
}