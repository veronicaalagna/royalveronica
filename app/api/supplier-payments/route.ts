import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// GET /api/supplier-payments?supplierId=...&orderId=...
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const supplierId = searchParams.get("supplierId") || undefined;
  const orderId = searchParams.get("orderId") || undefined;

  try {
    const where: any = {};
    if (supplierId) where.supplierId = supplierId;
    if (orderId) where.orderId = orderId;

    const items = await prisma.supplierPayment.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(items);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}

// POST /api/supplier-payments
// Body: { supplierId:string, orderId?:string, amount:number(centavos), note?:string }
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { supplierId, orderId, amount, note } = body ?? {};
    if (!supplierId) {
      return NextResponse.json({ error: "supplierId requerido" }, { status: 400 });
    }
    if (typeof amount !== "number" || !Number.isFinite(amount)) {
      return NextResponse.json({ error: "amount inválido" }, { status: 400 });
    }

    const created = await prisma.supplierPayment.create({
      data: {
        supplierId,
        orderId: orderId ?? null,
        amount: Math.round(amount), // ya viene en centavos
        note: note ?? null,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}
