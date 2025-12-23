import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function PUT(req: Request, { params }: { params: { supplierId: string; orderId: string; invoiceId: string } }) {
  const { supplierId, invoiceId } = params;
  const body = await req.json().catch(() => ({}));
  const kind = String(body.kind || "PROD") as "PROD" | "SERVICE" | "JV";

  const data: any = {
    kind,
    docType: body.docType ?? null,
    pos: body.pos === null || body.pos === undefined || body.pos === "" ? null : Number(body.pos),
    number: body.number ?? null,
    date: body.date ? new Date(body.date) : null,
  };

  if (kind === "SERVICE" || kind === "JV") {
    data.amountNet = Number(body.amountNet || 0);
  }

  await prisma.supplierInvoice.update({ where: { id: invoiceId }, data });

  revalidatePath(`/admin/suppliers/${supplierId}`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: { supplierId: string; orderId: string; invoiceId: string } }) {
  const { supplierId, invoiceId } = params;

  await prisma.supplierInvoice.delete({ where: { id: invoiceId } });

  revalidatePath(`/admin/suppliers/${supplierId}`);
  return NextResponse.json({ ok: true });
}
