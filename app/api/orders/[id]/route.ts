// app/api/orders/[id]/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic"; // evita cache en Vercel

// ---- Helper: shape para devolver la orden al front
function shapeOrder(o: any) {
  if (!o) return null;
  return {
    id: o.id,
    code: o.code,
    paymentMode: o.paymentMode ?? null,
    financingPlanId: o.financingPlanId ?? null,
    discount: Number(o.discount ?? 0),
    downPayment: Number(o.downPayment ?? 0),
    coinpayAdvance: Number(o.coinpayAdvance ?? 0),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    client: o.client ? { id: o.client.id, fullName: o.client.fullName } : null,
    seller: o.seller ? { id: o.seller.id, fullName: o.seller.fullName } : null,
    alliance: o.alliance ? { id: o.alliance.id, name: o.alliance.name } : null,
    supplier: o.supplier ? { id: o.supplier.id, name: o.supplier.name } : null,
    items: (o.items ?? []).map((it: any) => ({
      id: it.id,
      productId: it.productId,
      qty: Number(it.qty ?? 0),
      unitPrice: Number(it.unitPrice ?? 0),
      product: it.product ? { id: it.product.id, name: it.product.name } : null,
    })),
  };
}

// ========== GET /api/orders/[id] ==========
export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id: params.id },
      include: {
        client: { select: { id: true, fullName: true } },
        seller: { select: { id: true, fullName: true } },
        alliance: { select: { id: true, name: true } },
        supplier: { select: { id: true, name: true } },
        items: { include: { product: { select: { id: true, name: true } } } },
      },
    });
    if (!order) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }
    return NextResponse.json(shapeOrder(order));
  } catch (err: any) {
    console.error("GET /api/orders/[id] fatal:", err);
    return NextResponse.json(
      { error: err?.message ?? "Error al obtener la orden" },
      { status: 500 }
    );
  }
}

// ========== PUT /api/orders/[id] ==========
export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();

    const payload = {
      clientId: body.clientId || null,
      sellerId: body.sellerId || null,
      allianceId: body.allianceId || null,
      supplierId: body.supplierId || null,
      paymentMode: body.paymentMode ?? null,
      financingPlanId: body.financingPlanId || null,
      discount: Number(body.discount ?? 0),
      downPayment: Number(body.downPayment ?? 0),
      coinpayAdvance: Number(body.coinpayAdvance ?? 0),
    };

    await prisma.$transaction(async (tx) => {
      await tx.purchaseOrder.update({
        where: { id: params.id },
        data: payload,
      });

      await tx.purchaseItem.deleteMany({ where: { orderId: params.id } });

      const items: Array<{ productId: string; qty: number; unitPrice: number }> =
        Array.isArray(body.items) ? body.items : [];

      if (items.length) {
        await tx.purchaseItem.createMany({
          data: items
            .filter((i) => i.productId && Number(i.qty) > 0)
            .map((i) => ({
              orderId: params.id,
              productId: String(i.productId),
              qty: Number(i.qty ?? 0),
              unitPrice: Number(i.unitPrice ?? 0),
            })),
        });
      }
    });

    const fresh = await prisma.purchaseOrder.findUnique({
      where: { id: params.id },
      include: {
        client: { select: { id: true, fullName: true } },
        seller: { select: { id: true, fullName: true } },
        alliance: { select: { id: true, name: true } },
        supplier: { select: { id: true, name: true } },
        items: { include: { product: { select: { id: true, name: true } } } },
      },
    });

    return NextResponse.json(shapeOrder(fresh));
  } catch (err: any) {
    console.error("PUT /api/orders/[id] fatal:", err);
    return NextResponse.json(
      { error: err?.message ?? "No se pudo actualizar la orden" },
      { status: 500 }
    );
  }
}

// ========== DELETE /api/orders/[id] ==========
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const orderId = params.id;
  try {
    await prisma.$transaction(async (tx) => {
      // 0) Verificar existencia (opcional)
      // const exists = await tx.purchaseOrder.findUnique({ where: { id: orderId }, select: { id: true } });
      // if (!exists) return;

      // A) BankReceivables & BankSettlements
      const recs = await tx.bankReceivable.findMany({
        where: { orderId },
        select: { id: true },
      });
      const recIds = recs.map((r) => r.id);
      if (recIds.length) {
        await tx.bankSettlement.deleteMany({
          where: { receivableId: { in: recIds } },
        });
      }
      await tx.bankReceivable.deleteMany({ where: { id: { in: recIds } } });

      // B) BankCredits
      await tx.bankCredit.deleteMany({ where: { orderId } });

      // C) Invoices & Items (cliente)
      const invs = await tx.invoice.findMany({
        where: { orderId },
        select: { id: true },
      });
      const invIds = invs.map((i) => i.id);
      if (invIds.length) {
        await tx.invoiceItem.deleteMany({
          where: { invoiceId: { in: invIds } },
        });
        await tx.invoice.deleteMany({
          where: { id: { in: invIds } },
        });
      }

      // D) SupplierInvoices & Items (proveedor)
      const sinvs = await tx.supplierInvoice.findMany({
        where: { orderId },
        select: { id: true },
      });
      const sinvIds = sinvs.map((i) => i.id);
      if (sinvIds.length) {
        await tx.supplierInvoiceItem.deleteMany({
          where: { invoiceId: { in: sinvIds } },
        });
        await tx.supplierInvoice.deleteMany({
          where: { id: { in: sinvIds } },
        });
      }

      // E) Pagos / Comisiones vinculados a la orden
      await tx.orderPayment.deleteMany({ where: { orderId } });
      await tx.commissionPayment.deleteMany({ where: { orderId } });
      await tx.supplierPayment.deleteMany({ where: { orderId } });

      // F) Items de la orden
      await tx.purchaseItem.deleteMany({ where: { orderId } });

      // G) Finalmente la orden
      await tx.purchaseOrder.delete({ where: { id: orderId } });
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("DELETE /api/orders/[id] fatal:", err);
    // Respuesta clara con hint si es FK
    const msg =
      err?.code === "P2003"
        ? "No se pudo borrar por una relación pendiente (FK). Probá nuevamente; ya ajustamos el orden de borrado."
        : err?.message ?? "No se pudo borrar la orden";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
