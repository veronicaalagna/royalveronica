import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const where = q ? { OR: [
    { name: { contains: q, mode: "insensitive" } },
    { sku:  { contains: q, mode: "insensitive" } },
  ]} : {};
  const items = await prisma.product.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(()=>({}));
  const name = String(b.name||"").trim();
  const sku  = String(b.sku||"").trim();
  if (!name || !sku) return NextResponse.json({ error: "name y sku requeridos" }, { status: 400 });
  const costNoVat = Number(b.costNoVat||0)|0;
  const salePrice = Number(b.salePrice||0)|0;
  const supplierId = b.supplierId ? String(b.supplierId) : null;
  const p = await prisma.product.create({ data: { name, sku, costNoVat, salePrice, supplierId } });
  return NextResponse.json({ ok:true, product: p }, { status: 201 });
}