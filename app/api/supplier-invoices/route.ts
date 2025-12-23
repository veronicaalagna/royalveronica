// app/api/supplier-invoices/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET /api/supplier-invoices?supplierId=...
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const supplierId = searchParams.get("supplierId") || undefined;

  try {
    const where: any = {};
    if (supplierId) where.supplierId = supplierId;

    const items = await prisma.supplierInvoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        items: { include: { product: true } },
      },
    });

    return NextResponse.json(items);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}

// POST /api/supplier-invoices
// Body para kind==="PROD":
// { supplierId, orderId, kind:"PROD", vatPct:number, items?:[{productId, qty, unitCostCents}] }
// Si items es vacío/incorrecto, se prellena desde la orden (PurchaseItem) usando Product.costNoVat.
// Body para kind==="SERVICE":
// { supplierId, orderId, kind:"SERVICE", vatPct:number, amountNet:number(centavos) }
// Body para kind==="JV":
// { supplierId, orderId, kind:"JV", amountNet:number(centavos) }
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { supplierId, orderId, kind } = body ?? {};
    if (!supplierId || !orderId || !kind) {
      return NextResponse.json({ error: "supplierId, orderId y kind son requeridos" }, { status: 400 });
    }

    if (kind === "PROD") {
      const vatPct = Number(body.vatPct ?? 0);
      const incoming = Array.isArray(body.items) ? body.items : [];

      // ¿Ítems válidos enviados desde el front?
      const validIncoming = incoming.filter(
        (it: any) =>
          it &&
          typeof it === "object" &&
          typeof it.productId === "string" &&
          it.productId.length > 0 &&
          Number(it.qty) > 0
      );

      let itemsToCreate: Array<{ productId: string | null; qty: number; unitCostCents: number }> = [];

      if (validIncoming.length > 0) {
        itemsToCreate = validIncoming.map((it: any) => ({
          productId: it.productId ?? null,
          qty: Number(it.qty || 1),
          unitCostCents: Math.round(Number(it.unitCostCents || 0)), // centavos
        }));
      } else {
        // Fallback: armar desde la orden
        const order = await prisma.purchaseOrder.findUnique({
          where: { id: orderId },
          include: {
            items: { include: { product: true } },
          },
        });
        if (!order) {
          return NextResponse.json({ error: "Orden no encontrada para prellenar ítems" }, { status: 400 });
        }
        itemsToCreate = (order.items || []).map((oi) => ({
          productId: oi.productId ?? null,
          qty: Number(oi.qty || 1),
          unitCostCents: Math.round(Number(oi.product?.costNoVat ?? 0)), // centavos
        }));
      }

      const created = await prisma.supplierInvoice.create({
        data: {
          supplierId,
          orderId,
          kind: "PROD",
          vatPct,
          items: {
            create: itemsToCreate,
          },
        },
        include: { items: { include: { product: true } } },
      });

      return NextResponse.json(created, { status: 201 });
    }

    if (kind === "SERVICE") {
      const vatPct = Number(body.vatPct ?? 0);
      const amountNet = Math.round(Number(body.amountNet || 0));
      const created = await prisma.supplierInvoice.create({
        data: { supplierId, orderId, kind: "SERVICE", vatPct, amountNet },
      });
      return NextResponse.json(created, { status: 201 });
    }

    // JV
    const amountNet = Math.round(Number(body.amountNet || 0));
    const created = await prisma.supplierInvoice.create({
      data: { supplierId, orderId, kind: "JV", vatPct: 0, amountNet },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Error" }, { status: 500 });
  }
}
