import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function GET(_req: Request, { params }: { params: { supplierId: string; orderId: string } }) {
  const { supplierId, orderId } = params;
  const rows = await prisma.supplierPayment.findMany({
    where: { supplierId, orderId },
    orderBy: { createdAt: "desc" },
    select: { id: true, amount: true, note: true, createdAt: true },
  });
  return NextResponse.json(rows);
}

export async function POST(req: Request, { params }: { params: { supplierId: string; orderId: string } }) {
  const { supplierId, orderId } = params;
  const body = await req.json().catch(() => ({}));
  const amount = Number(body.amount || 0);
  const note = body.note ? String(body.note) : null;

  if (!amount || amount <= 0) {
    return NextResponse.json({ error: "Importe inválido" }, { status: 400 });
  }

  await prisma.supplierPayment.create({ data: { supplierId, orderId, amount, note } });

  revalidatePath(`/admin/suppliers/${supplierId}`);
  return NextResponse.json({ ok: true });
}
