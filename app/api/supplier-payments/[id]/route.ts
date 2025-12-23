import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// PUT /api/supplier-payments/[id]
// Body: { amount:number(centavos), note?:string }
export async function PUT(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const body = await _req.json();
    const { amount, note } = body ?? {};

    const updated = await prisma.supplierPayment.update({
      where: { id },
      data: {
        amount: typeof amount === "number" ? Math.round(amount) : undefined,
        note: typeof note === "string" ? note : undefined,
      },
    });

    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}

// DELETE /api/supplier-payments/[id]
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    await prisma.supplierPayment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}
