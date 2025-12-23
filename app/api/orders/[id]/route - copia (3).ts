import { NextRequest, NextResponse } from "next/server";
import prismaDefault, { prisma as prismaNamed } from "@/lib/prisma";

const prisma = (prismaNamed ?? prismaDefault) as typeof prismaNamed;

function jsonError(status: number, error: string, extra: any = {}) {
  return NextResponse.json({ ok: false, error, ...extra }, { status });
}

/**
 * GET /api/orders/[id]
 * (lo dejo por si tu UI lo usa para ver/editar)
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  try {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        client: true,
        seller: true,
        alliance: true,
        supplier: true,
        financingPlan: true,
        items: true,
        payments: true,
        invoices: {
          include: { items: true },
        },
        commissionPayments: true,
        supplierInvoices: {
          include: { items: true },
        },
      },
    });
    if (!order) return jsonError(404, "Orden no encontrada");
    return NextResponse.json(order);
  } catch (e: any) {
    return jsonError(500, "No se pudo obtener la orden", { detail: e?.message });
  }
}

/**
 * PUT /api/orders/[id]
 * (sin cambios funcionales, sólo passthrough; tu UI ya lo usa)
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    const body = await req.json().catch(() => ({}));

    // Campos permitidos a actualizar
    const data: any = {
      clientId: body.clientId ?? null,
      sellerId: body.sellerId ?? null,
      allianceId: body.allianceId ?? null,
      supplierId: body.supplierId ?? null,
      paymentMode: body.paymentMode ?? null,
      financingPlanId: body.financingPlanId ?? null,
      discount: Number(body.discount ?? 0),
      downPayment: Number(body.downPayment ?? 0),
      coinpayAdvance: Number(body.coinpayAdvance ?? 0),
    };

    // Ítems (reemplazo total si vienen en el body)
    const items = Array.isArray(body.items) ? body.items : null;

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.purchaseOrder.update({
        where: { id },
        data,
      });

      if (items) {
        // reemplazo completo de ítems
        await tx.purchaseItem.deleteMany({ where: { orderId: id } });
        if (items.length) {
          await tx.purchaseItem.createMany({
            data: items.map((it: any) => ({
              orderId: id,
              productId: String(it.productId),
              qty: Number(it.qty || 0),
              unitPrice: Number(it.unitPrice || 0),
            })),
          });
        }
      }

      return updated;
    });

    return NextResponse.json({ ok: true, order: result });
  } catch (e: any) {
    return jsonError(500, "No se pudo actualizar la orden", { detail: e?.message });
  }
}

/**
 * DELETE /api/orders/[id]
 * Borra en orden seguro todas las dependencias y finalmente la orden.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  try {
    // chequeo rápido de existencia
    const exists = await prisma.purchaseOrder.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return jsonError(404, "Orden no encontrada");

    await prisma.$transaction(async (tx) => {
      // 1) Ítems de la orden
      await tx.purchaseItem.deleteMany({ where: { orderId: id } });

      // 2) Pagos de la orden (OrderPayment)
      await tx.orderPayment.deleteMany({ where: { orderId: id } });

      // 3) Pagos de comisión asociados a la orden
      await tx.commissionPayment.deleteMany({ where: { orderId: id } });

      // 4) Pagos a proveedor asociados a la orden
      await tx.supplierPayment.deleteMany({ where: { orderId: id } });

      // 5) Receivables (si los estás usando para CARD/BANK_FIN)
      // Si aún no tenés el modelo, esto simplemente no hará nada.
      try {
        await tx.receivable.deleteMany({ where: { orderId: id } as any });
      } catch {
        // ignorar si el modelo no existe en este esquema
      }

      // 6) InvoiceItems de facturas de cliente (borramos ítems primero)
      await tx.invoiceItem.deleteMany({
        where: { invoice: { orderId: id } },
      });

      // 7) Facturas de cliente
      await tx.invoice.deleteMany({ where: { orderId: id } });

      // 8) Facturas de proveedor (sus ítems tienen onDelete: Cascade, pero igual funciona)
      await tx.supplierInvoice.deleteMany({ where: { orderId: id } });

      // 9) Finalmente, la orden
      await tx.purchaseOrder.delete({ where: { id } });
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    // P2003 = violación de FK por algún resto que no pudimos borrar
    if (e?.code === "P2003") {
      return jsonError(
        409,
        "No se pudo borrar por registros relacionados. Revisá que no queden dependencias.",
        { code: "FK_CONSTRAINT", detail: e?.message }
      );
    }
    return jsonError(500, "No se pudo borrar la orden", { detail: e?.message });
  }
}
