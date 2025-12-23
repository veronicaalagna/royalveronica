import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type InvoiceType = "PRODUCTS" | "SERVICES" | "JV";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const orderId: string | undefined = body?.orderId;
    const type: InvoiceType | undefined = body?.type;
    const number: string | null = body?.number ?? null; // opcional
    const dateStr: string | undefined = body?.date;      // opcional (yyyy-mm-dd)
    const items: Array<{ description: string; qty: number; unitPrice: number }> =
      Array.isArray(body?.items) ? body.items : [];

    if (!orderId) return NextResponse.json({ error: "orderId requerido" }, { status: 400 });
    if (!type || !["PRODUCTS", "SERVICES", "JV"].includes(type))
      return NextResponse.json({ error: "type inválido" }, { status: 400 });
    if (!items.length) return NextResponse.json({ error: "items vacíos" }, { status: 400 });

    // Validación simple
    for (const it of items) {
      if (!it.description || typeof it.description !== "string") {
        return NextResponse.json({ error: "description inválida" }, { status: 400 });
      }
      if (typeof it.qty !== "number" || it.qty <= 0) {
        return NextResponse.json({ error: "qty inválida" }, { status: 400 });
      }
      if (typeof it.unitPrice !== "number" || it.unitPrice < 0) {
        return NextResponse.json({ error: "unitPrice inválido" }, { status: 400 });
      }
    }

    const created = await prisma.invoice.create({
      data: {
        orderId,
        type,        // enum del schema (PRODUCTS | SERVICES | JV)
        number,      // string/nullable
        ...(dateStr ? { createdAt: new Date(dateStr) } : {}),
        items: {
          create: items.map((it) => ({
            description: it.description,
            qty: it.qty,
            unitPrice: it.unitPrice, // en CENTAVOS
          })),
        },
      },
      select: { id: true },
    });

    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: "No se pudo crear la factura" }, { status: 500 });
  }
}
