import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const orderId = (await Promise.resolve(params)).id;
  const items = await prisma.supplierInvoice.findMany({
    where: { orderId },
    include: {
      supplier: { select: { id:true, name:true } },
      items: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ items });
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const orderId = (await Promise.resolve(params)).id;
  const body = await req.json();

  const supplierId = String(body.supplierId || "");
  const kind = String(body.kind || "PROD") as "PROD" | "SERVICE" | "JV";
  const docType = body.docType ?? null;
  const pos = body.pos ?? null;
  const number = body.number ?? null;
  const date = body.date ? new Date(body.date) : null;
  const vatPct = kind === "JV" ? 0 : (body.vatPct ?? null);

  if (!supplierId) return new NextResponse("Falta supplierId", { status: 400 });

  if (kind === "PROD") {
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return new NextResponse("Sin renglones", { status: 400 });

    const created = await prisma.supplierInvoice.create({
      data: {
        orderId, supplierId, kind, docType, pos, number, date, vatPct,
        items: {
          create: items.map((it:any) => ({
            orderItemId: it.orderItemId ?? null,
            productId: it.productId ?? null,
            qty: Number(it.qty || 0),
            unitCostCents: Number(it.unitCostCents || 0),
          }))
        }
      },
      include: { supplier: true, items: true }
    });
    return NextResponse.json({ ok:true, id: created.id });
  } else {
    const amountNet = Number(body.amountNet || 0);
    const created = await prisma.supplierInvoice.create({
      data: { orderId, supplierId, kind, docType, pos, number, date, vatPct, amountNet },
      include: { supplier: true, items: true }
    });
    return NextResponse.json({ ok:true, id: created.id });
  }
}