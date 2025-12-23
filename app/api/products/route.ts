import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

function shapeProduct(p: any) {
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    salePrice: Number(p.salePrice ?? 0), // ARS enteros
    costNoVat: Number(p.costNoVat ?? 0), // ARS enteros
    supplier: p.supplier ? { id: p.supplier.id, name: p.supplier.name } : null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function GET() {
  try {
    const list = await prisma.product.findMany({
      include: { supplier: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(list.map(shapeProduct));
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Error listando productos" },
      { status: 500 },
    );
  }
}

// (Opcional) alta simple
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = {
      name: String(body?.name || "Producto"),
      sku: String(body?.sku || "").trim(),
      salePrice: Number(body?.salePrice ?? 0) || 0,
      costNoVat: Number(body?.costNoVat ?? 0) || 0,
      supplierId: body?.supplierId ? String(body.supplierId) : null,
    };
    if (!data.sku) {
      return NextResponse.json({ error: "Falta SKU" }, { status: 400 });
    }
    const created = await prisma.product.create({ data, include: { supplier: true } });
    return NextResponse.json(shapeProduct(created), { status: 201 });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Error creando producto" },
      { status: 500 },
    );
  }
}
