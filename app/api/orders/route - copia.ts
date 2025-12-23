// /app/api/orders/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { upsertCoinpaySupplierPayment } from "@/lib/accounting";

/** Genera un código único tipo OC-YYYYMMDDHHmmss */
function makeOrderCode(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  return `OC-${yyyy}${mm}${dd}${hh}${mi}${ss}`;
}

/** Normaliza fechas (00:00 y 23:59:59.999) en la zona UTC */
function startOfDayISO(d: Date) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
  return x;
}
function endOfDayISO(d: Date) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
  return x;
}

/** Campos que devolvemos para que el front tenga todo lo que usa hoy */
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

/* =============================
   GET /api/orders
   Filtro opcional ?from=YYYY-MM-DD&to=YYYY-MM-DD (por createdAt)
   Si no vienen, devuelve todas.
============================= */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: any = {};
    if (from || to) {
      where.createdAt = {};
      if (from) {
        const f = new Date(`${from}T00:00:00.000Z`);
        where.createdAt.gte = startOfDayISO(f);
      }
      if (to) {
        const t = new Date(`${to}T00:00:00.000Z`);
        where.createdAt.lte = endOfDayISO(t);
      }
    }

    const orders = await prisma.purchaseOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: orderInclude,
    });

    return NextResponse.json(orders);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error listando órdenes" }, { status: 500 });
  }
}

/* =============================
   POST /api/orders
   Crea orden + items y sincroniza pago auto por Coinpay
============================= */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));

    // Payload esperado
    const clientId: string | null = body.clientId ?? null;
    const sellerId: string | null = body.sellerId ?? null;
    const allianceId: string | null = body.allianceId ?? null;
    const supplierId: string | null = body.supplierId ?? null;

    const paymentMode: "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN" | null =
      body.paymentMode ?? null;

    const financingPlanId: string | null = body.financingPlanId ?? null;

    const discount = Number(body.discount ?? 0) || 0;
    const downPayment = Number(body.downPayment ?? 0) || 0;
    const coinpayAdvance = Number(body.coinpayAdvance ?? 0) || 0;

    const items: Array<{ productId: string; qty: number; unitPrice: number }> = Array.isArray(
      body.items
    )
      ? body.items
          .filter((it: any) => it?.productId && Number(it?.qty) > 0)
          .map((it: any) => ({
            productId: String(it.productId),
            qty: Number(it.qty || 0),
            unitPrice: Number(it.unitPrice || 0),
          }))
      : [];

    if (!items.length) {
      return NextResponse.json({ error: "La orden debe tener al menos 1 ítem" }, { status: 400 });
    }

    // Código único
    const code = makeOrderCode();

    // Creamos la orden con sus items
    const created = await prisma.purchaseOrder.create({
      data: {
        code,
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
          create: items.map((it) => ({
            productId: it.productId,
            qty: it.qty,
            unitPrice: it.unitPrice,
          })),
        },
      },
      include: orderInclude,
    });

    // 🔁 Sincroniza/crea el pago al proveedor por Coinpay (si corresponde)
    await upsertCoinpaySupplierPayment(created.id);

    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "No se pudo crear la orden" }, { status: 400 });
  }
}
