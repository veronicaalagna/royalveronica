import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * GET /api/client-invoices?limit=50&order=desc&orderId=xxx
 * Devuelve { items: [...] } con orden y cliente enriquecidos
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(Number(searchParams.get("limit") || 50), 200);
    const orderDir = (searchParams.get("order") || "desc").toLowerCase() === "asc" ? "asc" : "desc";
    const orderId = searchParams.get("orderId") || undefined;

    const where = orderId ? { orderId } : {};

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: { createdAt: orderDir as "asc" | "desc" },
      take: limit,
      include: {
        items: { select: { id: true, description: true, qty: true, unitPrice: true } },
        order: {
          select: {
            id: true,
            code: true,
            client: { select: { fullName: true } },
          },
        },
      },
    });

    return NextResponse.json({
      items: invoices.map((iv) => ({
        id: iv.id,
        orderId: iv.orderId,
        type: iv.type,           // "PRODUCTS" | "SERVICES" | "JV"
        vatPct: iv.vatPct,
        docType: iv.docType,
        pos: iv.pos,
        number: iv.number,
        date: iv.date ? iv.date.toISOString() : null,
        createdAt: iv.createdAt.toISOString(),
        items: iv.items,
        _orderCode: iv.order?.code ?? null,
        _clientName: iv.order?.client?.fullName ?? null,
      })),
    });
  } catch (e: any) {
    return new NextResponse(e?.message || "Error", { status: 500 });
  }
}

/**
 * POST /api/client-invoices
 * Body:
 *  {
 *    orderId: string,
 *    type: "PRODUCTS" | "SERVICES" | "JV",
 *    vatPct?: number,
 *    items: [{ description?: string, qty: number, unitPrice: number, productId?: string }],
 *    date?: string, number?: string, docType?: string, pos?: number
 *  }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const orderId: string = body?.orderId;
    const type: "PRODUCTS" | "SERVICES" | "JV" = body?.type || "SERVICES";
    const vatPct: number | null =
      typeof body?.vatPct === "number" ? Math.max(0, Math.min(27, body.vatPct)) : null;

    if (!orderId) return new NextResponse("orderId es requerido", { status: 400 });
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return new NextResponse("items es requerido", { status: 400 });
    }

    const itemsData = body.items.map((it: any) => ({
      description: it?.description ?? null,
      qty: Math.max(1, Number(it?.qty || 1)),
      unitPrice: Math.round(Number(it?.unitPrice || 0)), // PESOS
      productId: it?.productId ?? null,
    }));

    const date = body?.date ? new Date(body.date) : undefined;
    const number = body?.number ?? undefined;
    const docType = body?.docType ?? undefined;
    const pos = typeof body?.pos === "number" ? body.pos : undefined;

    const created = await prisma.invoice.create({
      data: {
        orderId,
        type,
        vatPct,
        date,
        number,
        docType,
        pos,
        items: { create: itemsData },
      },
      include: {
        items: { select: { id: true, description: true, qty: true, unitPrice: true } },
        order: { select: { code: true, client: { select: { fullName: true } } } },
      },
    });

    return NextResponse.json(
      {
        id: created.id,
        orderId: created.orderId,
        type: created.type,
        vatPct: created.vatPct,
        date: created.date ? created.date.toISOString() : null,
        number: created.number,
        createdAt: created.createdAt.toISOString(),
        items: created.items,
        _orderCode: created.order?.code ?? null,
        _clientName: created.order?.client?.fullName ?? null,
      },
      { status: 201 }
    );
  } catch (e: any) {
    return new NextResponse(e?.message || "Error", { status: 500 });
  }
}
