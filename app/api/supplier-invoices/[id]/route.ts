import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// PUT /api/supplier-invoices/[id]
export async function PUT(_req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const body = await _req.json();
    const { kind } = body ?? {};

    if (!kind) {
      return NextResponse.json({ error: "kind requerido" }, { status: 400 });
    }

    if (kind === "PROD") {
      const vatPct = Number(body.vatPct ?? 0);
      const items = Array.isArray(body.items) ? body.items : [];

      // Reemplazo “todo” para simplificar
      const updated = await prisma.supplierInvoice.update({
        where: { id },
        data: {
          kind: "PROD",
          vatPct,
          amountNet: null,
          items: {
            deleteMany: {},
            create: items.map((it: any) => ({
              productId: it.productId ?? null,
              qty: Number(it.qty || 1),
              unitCostCents: Math.round(Number(it.unitCostCents || 0)),
            })),
          },
        },
        include: { items: { include: { product: true } } },
      });

      return NextResponse.json(updated);
    }

    if (kind === "SERVICE") {
      const vatPct = Number(body.vatPct ?? 0);
      const amountNet = Math.round(Number(body.amountNet || 0));
      const updated = await prisma.supplierInvoice.update({
        where: { id },
        data: {
          kind: "SERVICE",
          vatPct,
          amountNet,
          items: { deleteMany: {} },
        },
      });
      return NextResponse.json(updated);
    }

    // JV
    const amountNet = Math.round(Number(body.amountNet || 0));
    const updated = await prisma.supplierInvoice.update({
      where: { id },
      data: {
        kind: "JV",
        vatPct: 0,
        amountNet,
        items: { deleteMany: {} },
      },
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}

// DELETE /api/supplier-invoices/[id]
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    // items tienen onDelete: Cascade en tu schema; si no, borrarlos antes:
    await prisma.supplierInvoice.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}
