import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function GET(_req: Request, { params }: { params: { supplierId: string; orderId: string } }) {
  const { orderId, supplierId } = params;
  const rows = await prisma.supplierInvoice.findMany({
    where: { orderId, supplierId },
    orderBy: { createdAt: "desc" },
    select: { id: true, kind: true, docType: true, pos: true, number: true, date: true, amountNet: true },
  });
  return NextResponse.json(rows);
}

export async function POST(req: Request, { params }: { params: { supplierId: string; orderId: string } }) {
  const { supplierId, orderId } = params;
  const body = await req.json().catch(() => ({}));
  const kind = String(body.kind || "SERVICE") as "PROD" | "SERVICE" | "JV";

  const data: any = {
    supplierId,
    orderId,
    kind,
    docType: body.docType ?? null,
    pos: body.pos === null || body.pos === undefined || body.pos === "" ? null : Number(body.pos),
    number: body.number ?? null,
    date: body.date ? new Date(body.date) : null,
  };

  if (kind === "SERVICE" || kind === "JV") {
    data.amountNet = Number(body.amountNet || 0); // ARS neto, enteros
  }

  await prisma.supplierInvoice.create({ data });

  revalidatePath(`/admin/suppliers/${supplierId}`);
  return NextResponse.json({ ok: true });
}
