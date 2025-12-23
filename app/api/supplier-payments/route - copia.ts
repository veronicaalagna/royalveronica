import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// POST /api/supplier-payments
// body: { supplierId: string, orderId?: string, amount: number, note?: string }
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const supplierId = String(body?.supplierId || "");
    const orderId = body?.orderId ? String(body.orderId) : null;
    const amount = Number(body?.amount || 0);
    const note = String(body?.note || "");

    if (!supplierId || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const created = await prisma.supplierPayment.create({
      data: { supplierId, orderId, amount, note },
    });

    return NextResponse.json(created);
  } catch (e: any) {
    console.error("POST /supplier-payments error:", e);
    return NextResponse.json({ error: e?.message || "Error" }, { status: 500 });
  }
}
