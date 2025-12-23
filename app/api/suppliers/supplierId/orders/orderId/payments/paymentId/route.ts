import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function PUT(req: Request, { params }: { params: { supplierId: string; orderId: string; paymentId: string } }) {
  const { supplierId, paymentId } = params;
  const body = await req.json().catch(() => ({}));
  const amount = Number(body.amount || 0);
  const note = body.note ? String(body.note) : null;

  if (!amount || amount <= 0) {
    return NextResponse.json({ error: "Importe inválido" }, { status: 400 });
  }

  await prisma.supplierPayment.update({ where: { id: paymentId }, data: { amount, note } });

  revalidatePath(`/admin/suppliers/${supplierId}`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: { supplierId: string; orderId: string; paymentId: string } }) {
  const { supplierId, paymentId } = params;

  await prisma.supplierPayment.delete({ where: { id: paymentId } });

  revalidatePath(`/admin/suppliers/${supplierId}`);
  return NextResponse.json({ ok: true });
}
