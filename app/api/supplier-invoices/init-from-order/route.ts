import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { orderId, type } = await req.json();

    if (!orderId || !type) {
      return NextResponse.json({ error: "orderId y type requeridos" }, { status: 400 });
    }

    const order = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      include: {
        supplier: { select: { id: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, costNoVat: true } }
          }
        }
      }
    });
    if (!order) return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    if (!order.supplier?.id) return NextResponse.json({ error: "La orden no tiene proveedor vinculado" }, { status: 400 });

    const isJV = type === "JV";
    const invoice = await prisma.supplierInvoice.create({
      data: {
        orderId,
        supplierId: order.supplier.id,
        type,
        vatBps: isJV ? 0 : 2100,
        items: {
          create: type === "PRODUCTS"
            ? order.items.map((it:any) => {
                const unit = Number(it?.unitCost ?? it?.product?.costNoVat ?? 0); // si tu item tiene otro campo, ajustá aquí
                const qty  = Number(it.qty || 1);
                return {
                  productId: it.productId ?? null,
                  description: it.product?.name ?? it.description ?? "-",
                  qty,
                  unitCost: unit,
                  lineTotal: qty * unit
                };
              })
            : []
        }
      },
      include: { items: true }
    });

    // Totales
    const subtotal = invoice.items.reduce((a,i)=> a + (i.qty * i.unitCost), 0);
    const vat = isJV ? 0 : Math.round(subtotal * (invoice.vatBps/10000));
    const total = subtotal + vat;

    const full = await prisma.supplierInvoice.update({
      where: { id: invoice.id },
      data: { subtotal, vatAmount: vat, total },
      include: {
        order: { select: { id:true, code:true } },
        supplier: { select: { id:true, name:true } },
        items: { include: { product: { select: { id:true, name:true } } } },
      }
    });

    return NextResponse.json(full, { status: 201 });
  } catch (e:any) {
    return NextResponse.json({ error: e?.message || "Error" }, { status: 500 });
  }
}