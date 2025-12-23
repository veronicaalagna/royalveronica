// app/api/orders/route.ts
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Genera el próximo código secuencial tipo ORD-000001
async function generateNextCode() {
  // Tomamos la última por fecha de creación (o por código si preferís)
  const last = await prisma.purchaseOrder.findFirst({
    orderBy: { createdAt: "desc" },
    select: { code: true },
  });

  const prev = last?.code ?? "";
  const m = typeof prev === "string" ? prev.match(/(\d+)\s*$/) : null;
  const nextNum = m ? String(parseInt(m[1], 10) + 1).padStart(m[1].length, "0") : "000001";
  const prefix = m ? prev.slice(0, prev.length - m[1].length) : "ORD-";
  return `${prefix}${nextNum}`;
}

// Normaliza valores string vacíos a null/undefined
function optId(v: any) {
  const s = String(v ?? "");
  return s && s !== "null" && s !== "undefined" ? s : undefined;
}

// ---- GET /api/orders  (listado con filtros simples) ----
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const supplierId = searchParams.get("supplierId") || undefined;
    const paymentMode = searchParams.get("paymentMode") || undefined;

    const where: any = {};
    if (supplierId) where.supplierId = supplierId;
    if (paymentMode) where.paymentMode = paymentMode;

    const orders = await prisma.purchaseOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        client: { select: { id: true, fullName: true } },
        seller: { select: { id: true, fullName: true } },
        alliance: { select: { id: true, name: true } },
        supplier: { select: { id: true, name: true } },
        financingPlan: { select: { id: true, installments: true, interestBps: true } },
        items: true,
      },
    });

    return NextResponse.json(orders, { status: 200 });
  } catch (e: any) {
    console.error("GET /api/orders error", e);
    return NextResponse.json({ error: e?.message || "Error interno" }, { status: 500 });
  }
}

// ---- POST /api/orders  (crear) ----
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));

    // Campos esperados
    const clientId = optId(body.clientId);
    const sellerId = optId(body.sellerId);
    const allianceId = optId(body.allianceId);
    const supplierId = optId(body.supplierId);
    const paymentMode = body.paymentMode as "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";
    const financingPlanId = optId(body.financingPlanId);

    const discount = Number(body.discount || 0);
    const downPayment = Number(body.downPayment || 0);
    const coinpayAdvance = Number(body.coinpayAdvance || 0);

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const items = rawItems
      .filter((it: any) => it?.productId && Number(it?.qty) > 0)
      .map((it: any) => ({
        productId: String(it.productId),
        qty: Number(it.qty),
        unitPrice: Number(it.unitPrice || 0),
      }));

    if (!clientId) return NextResponse.json({ error: "Falta clientId" }, { status: 400 });
    if (!supplierId) return NextResponse.json({ error: "Falta supplierId" }, { status: 400 });
    if (!paymentMode) return NextResponse.json({ error: "Falta paymentMode" }, { status: 400 });
    if (!items.length) return NextResponse.json({ error: "La orden no tiene ítems" }, { status: 400 });

    // Si no vino code, lo generamos
    let code: string = String(body.code || "");
    if (!code) {
      code = await generateNextCode();
    }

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
      select: {
        id: true,
        code: true,
        supplierId: true,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    console.error("POST /api/orders error", e);
    // Prisma suele traer e.meta.cause o e.message
    return NextResponse.json({ error: e?.message || "Error interno" }, { status: 400 });
  }
}

// (Opcional) si querés impedir otros métodos:
export async function PUT() {
  return NextResponse.json({ error: "Use /api/orders/[id] para actualizar" }, { status: 405 });
}
export async function PATCH() {
  return NextResponse.json({ error: "Use /api/orders/[id] para actualizar" }, { status: 405 });
}
export async function DELETE() {
  return NextResponse.json({ error: "Use /api/orders/[id] para eliminar" }, { status: 405 });
}
