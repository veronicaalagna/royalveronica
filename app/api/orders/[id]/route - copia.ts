import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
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
        financingPlan: { select: { installments: true, interestBps: true, id: true } },
        items: {
          select: {
            id: true,
            productId: true,
            qty: true,
            unitPrice: true,
            product: { select: { name: true, sku: true } },
          },
        },
      },
    });
    if (!order) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }
    return NextResponse.json(order);
  } catch (e: any) {
    console.error("orders/[id].GET error:", e);
    return NextResponse.json(
      { error: "No se pudo obtener la orden", detail: String(e?.message || e) },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const b = await req.json();
    const {
      clientId, sellerId, allianceId, supplierId,
      paymentMode, financingPlanId,
      discount, downPayment, coinpayAdvance,
      items
    } = b || {};

    // estrategia simple: reemplazar items
    let itemsOps = {};
    if (Array.isArray(items)) {
      const cleaned = items
        .filter((it: any) => it?.productId && Number(it?.qty) > 0)
        .map((it: any) => ({
          productId: String(it.productId),
          qty: Number(it.qty) || 1,
          unitPrice: Number(it.unitPrice || 0),
        }));

      itemsOps = {
        items: {
          deleteMany: { orderId: params.id },
          createMany: { data: cleaned },
        },
      };
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id: params.id },
      data: {
        ...(clientId === undefined ? {} : { clientId: clientId || null }),
        ...(sellerId === undefined ? {} : { sellerId: sellerId || null }),
        ...(allianceId === undefined ? {} : { allianceId: allianceId || null }),
        ...(supplierId === undefined ? {} : { supplierId: supplierId || null }),
        ...(paymentMode === undefined ? {} : { paymentMode }),
        ...(financingPlanId === undefined
          ? {}
          : { financingPlanId: financingPlanId || null }),
        ...(discount === undefined ? {} : { discount: Number(discount) || 0 }),
        ...(downPayment === undefined ? {} : { downPayment: Number(downPayment) || 0 }),
        ...(coinpayAdvance === undefined ? {} : { coinpayAdvance: Number(coinpayAdvance) || 0 }),
        ...itemsOps,
      },
      include: { items: true },
    });

    return NextResponse.json({ ok: true, id: updated.id });
  } catch (e: any) {
    console.error("orders/[id].PUT error:", e);
    return NextResponse.json(
      { error: "No se pudo actualizar la orden", detail: String(e?.message || e) },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // borrar dependencias que referencian la orden (pagos, facturas, ítems)
    await prisma.invoice.deleteMany({ where: { orderId: params.id } });
    await prisma.orderPayment.deleteMany({ where: { orderId: params.id } });
    await prisma.supplierPayment.deleteMany({ where: { orderId: params.id } });
    await prisma.supplierInvoice.deleteMany({ where: { orderId: params.id } });
    await prisma.purchaseItem.deleteMany({ where: { orderId: params.id } });

    await prisma.purchaseOrder.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("orders/[id].DELETE error:", e);
    return NextResponse.json(
      { error: "No se pudo eliminar la orden", detail: String(e?.message || e) },
      { status: 500 }
    );
  }
}
