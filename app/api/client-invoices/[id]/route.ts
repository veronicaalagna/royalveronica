import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/** GET /api/client-invoices/[id] */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const iv = await prisma.invoice.findUnique({
      where: { id },
      include: {
        items: { select: { id: true, description: true, qty: true, unitPrice: true } },
        order: { select: { code: true, client: { select: { fullName: true } } } },
      },
    });
    if (!iv) return new NextResponse("No encontrado", { status: 404 });

    return NextResponse.json({
      id: iv.id,
      orderId: iv.orderId,
      type: iv.type,
      vatPct: iv.vatPct,
      date: iv.date ? iv.date.toISOString() : null,
      number: iv.number,
      createdAt: iv.createdAt.toISOString(),
      items: iv.items,
      _orderCode: iv.order?.code ?? null,
      _clientName: iv.order?.client?.fullName ?? null,
    });
  } catch (e: any) {
    return new NextResponse(e?.message || "Error", { status: 500 });
  }
}

/**
 * PUT /api/client-invoices/[id]
 * Actualiza campos básicos; si llegan items, reemplaza detalle completo.
 */
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const body = await req.json();

    const data: any = {};
    if (body?.type) data.type = body.type;
    if (typeof body?.vatPct === "number") data.vatPct = Math.max(0, Math.min(27, body.vatPct));
    if (body?.date) data.date = new Date(body.date);
    if (typeof body?.number === "string") data.number = body.number;
    if (typeof body?.docType === "string") data.docType = body.docType;
    if (typeof body?.pos === "number") data.pos = body.pos;

    // si llegan items, reemplazamos todo
    if (Array.isArray(body?.items)) {
      await prisma.invoiceItem.deleteMany({ where: { invoiceId: id } });
      await prisma.invoiceItem.createMany({
        data: body.items.map((it: any) => ({
          invoiceId: id,
          description: it?.description ?? null,
          qty: Math.max(1, Number(it?.qty || 1)),
          unitPrice: Math.round(Number(it?.unitPrice || 0)),
          productId: it?.productId ?? null,
        })),
      });
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data,
      include: {
        items: { select: { id: true, description: true, qty: true, unitPrice: true } },
        order: { select: { code: true, client: { select: { fullName: true } } } },
      },
    });

    return NextResponse.json({
      id: updated.id,
      orderId: updated.orderId,
      type: updated.type,
      vatPct: updated.vatPct,
      date: updated.date ? updated.date.toISOString() : null,
      number: updated.number,
      createdAt: updated.createdAt.toISOString(),
      items: updated.items,
      _orderCode: updated.order?.code ?? null,
      _clientName: updated.order?.client?.fullName ?? null,
    });
  } catch (e: any) {
    return new NextResponse(e?.message || "Error", { status: 500 });
  }
}

/** DELETE /api/client-invoices/[id] */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    await prisma.invoiceItem.deleteMany({ where: { invoiceId: id } });
    await prisma.invoice.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (e: any) {
    return new NextResponse(e?.message || "Error", { status: 500 });
  }
}
