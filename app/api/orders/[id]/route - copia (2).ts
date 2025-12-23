// /app/api/orders/[id]/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { upsertCoinpaySupplierPayment } from "@/lib/accounting";

/** Qué relaciones devolvemos al front */
const orderInclude = {
  client: true,
  seller: true,
  alliance: true,
  supplier: true,
  items: {
    include: {
      product: true,
    },
  },
} as const;

/** Normaliza números seguros */
const num = (v: any, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

/** ===========================
 *  GET /api/orders/[id]
 *  Trae una orden con relaciones
 *  =========================== */
export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: orderInclude,
    });
    if (!order) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }
    return NextResponse.json(order);
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Error obteniendo la orden" },
      { status: 500 }
    );
  }
}

/** ===========================
 *  PUT /api/orders/[id]
 *  Actualiza campos + reemplaza items
 *  Luego sincroniza el pago al proveedor por Coinpay (3.2)
 *  =========================== */
export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const body = await req.json().catch(() => ({}));

    // Campos editables (mantengo nombres que ya usa tu front)
    const clientId: string | null = body.clientId ?? null;
    const sellerId: string | null = body.sellerId ?? null;
    const allianceId: string | null = body.allianceId ?? null;
    const supplierId: string | null = body.supplierId ?? null;

    const paymentMode:
      | "CASH"
      | "OWN_FIN"
      | "CARD"
      | "BANK_FIN"
      | null = body.paymentMode ?? null;

    const financingPlanId: string | null = body.financingPlanId ?? null;

    const discount = num(body.discount, 0);
    const downPayment = num(body.downPayment, 0);
    const coinpayAdvance = num(body.coinpayAdvance, 0);

    const items: Array<{ productId: string; qty: number; unitPrice: number }> =
      Array.isArray(body.items)
        ? body.items
            .filter((it: any) => it?.productId && num(it?.qty) > 0)
            .map((it: any) => ({
              productId: String(it.productId),
              qty: num(it.qty, 0),
              unitPrice: num(it.unitPrice, 0),
            }))
        : [];

    if (!items.length) {
      return NextResponse.json(
        { error: "La orden debe tener al menos 1 ítem" },
        { status: 400 }
      );
    }

    // Verifico existencia previa
    const exists = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!exists) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }

    // Actualización + reemplazo de ítems en una sola operación
    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        clientId,
        sellerId,
        allianceId,
        supplierId,
        paymentMode,
        financingPlanId,
        discount,
        downPayment,
        coinpayAdvance,
        items: {
          // borra los ítems actuales de esta orden y crea los nuevos
          deleteMany: {},
          create: items.map((it) => ({
            productId: it.productId,
            qty: it.qty,
            unitPrice: it.unitPrice,
          })),
        },
      },
      include: orderInclude,
    });

    // 🔁 Punto 3.2: Sincroniza/crea el pago al proveedor por Coinpay (si corresponde)
    await upsertCoinpaySupplierPayment(updated.id);

    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "No se pudo actualizar la orden" },
      { status: 400 }
    );
  }
}

/** ===========================
 *  DELETE /api/orders/[id]
 *  (opcional) elimina la orden
 *  =========================== */
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;

    // Si tenés relaciones con onDelete: Cascade en Prisma, alcanza con esto.
    // Si no, y necesitás borrar manualmente (pagos, etc.), avisame y te lo dejo transaccional.
    const deleted = await prisma.purchaseOrder.delete({
      where: { id },
    });

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "No se pudo eliminar la orden" },
      { status: 400 }
    );
  }
}
