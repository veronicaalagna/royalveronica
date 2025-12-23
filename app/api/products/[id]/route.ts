import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Normalizo a entero en pesos (sin centavos)
function toInt(v: any) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

// PUT /api/products/[id] -> actualizar producto
export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;

    const b = await req.json().catch(() => ({}));
    const name = String(b?.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Falta nombre" }, { status: 400 });

    const data: any = {
      name,
      sku: b?.sku ? String(b.sku).trim() : null,
      costNoVat: toInt(b?.costNoVat),
      salePrice: toInt(b?.salePrice),
      supplierId: b?.supplierId ? String(b.supplierId) : null,
    };

    const updated = await prisma.product.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (e: any) {
    console.error("products.PUT error:", e);
    return NextResponse.json({ error: e?.message || "Unexpected error" }, { status: 500 });
  }
}

// DELETE /api/products/[id] -> eliminar producto
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("products.DELETE error:", e);
    return NextResponse.json({ error: e?.message || "Unexpected error" }, { status: 500 });
  }
}