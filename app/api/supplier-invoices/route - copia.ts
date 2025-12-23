import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// POST /api/supplier-invoices
// body (SERVICE/JV):
//   { supplierId, orderId, kind: "SERVICE"|"JV", amount: number, vatPct?: number, docType?, pos?, number?, date? }
// body (PROD):
//   { supplierId, orderId, kind: "PROD", items: [{ productId, qty, unitCost: number }], vatPct?: number, docType?, pos?, number?, date? }
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const supplierId = String(b?.supplierId || "");
    const orderId = String(b?.orderId || "");
    const kind = String(b?.kind || "PROD") as "PROD" | "SERVICE" | "JV";
    const vatPct = b?.vatPct != null ? Number(b.vatPct) : null;
    const docType = b?.docType ?? null;
    const pos = b?.pos != null ? Number(b.pos) : null;
    const number = b?.number ?? null;
    const date = b?.date ? new Date(b.date) : null;

    if (!supplierId || !orderId) {
      return NextResponse.json({ error: "supplierId y orderId son requeridos" }, { status: 400 });
    }

    if (kind === "SERVICE" || kind === "JV") {
      const amount = Number(b?.amount || 0);
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
      }
      const inv = await prisma.supplierInvoice.create({
        data: {
          supplierId,
          orderId,
          kind,
          amountNet: amount, // guardo en pesos enteros
          vatPct,
          docType,
          pos,
          number,
          date,
        },
      });
      return NextResponse.json(inv);
    }

    // kind === "PROD"
    const rawItems = Array.isArray(b?.items) ? b.items : [];
    if (!rawItems.length) {
      return NextResponse.json({ error: "Items requeridos para PROD" }, { status: 400 });
    }

    // unitCost en pesos enteros (no dividimos por 100)
    const items = rawItems.map((it: any) => ({
      productId: String(it.productId),
      qty: Number(it.qty || 0),
      unitCostCents: Number(it.unitCost || 0), // usamos el campo pero cargamos pesos enteros por tu preferencia
    })).filter((x: any) => x.productId && x.qty > 0 && x.unitCostCents > 0);

    if (!items.length) {
      return NextResponse.json({ error: "Items inválidos" }, { status: 400 });
    }

    const created = await prisma.supplierInvoice.create({
      data: {
        supplierId,
        orderId,
        kind: "PROD",
        vatPct,
        docType,
        pos,
        number,
        date,
        items: {
          create: items.map((it: any) => ({
            productId: it.productId,
            qty: it.qty,
            unitCostCents: it.unitCostCents,
          })),
        },
      },
      include: { items: true },
    });

    return NextResponse.json(created);
  } catch (e: any) {
    console.error("POST /supplier-invoices error:", e);
    return NextResponse.json({ error: e?.message || "Error" }, { status: 500 });
  }
}
