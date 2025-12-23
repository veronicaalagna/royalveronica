import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const rows = await prisma.supplier.findMany({ orderBy: { createdAt: "desc" }});
  return NextResponse.json(rows.map(s=>({
    id: s.id,
    name: s.name,
    cuit: s.cuit,
    phone: s.phone,
    address: s.address,
    zip: s.zip,
    email: s.email,
    bankName: s.bankName,
    bankAccount: s.bankAccount,
  })));
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(()=> ({}));
  const name = String(b.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });
  const data:any = { name };
  if ("cuit"       in b) data.cuit       = b.cuit       === null ? null : String(b.cuit ?? "");
  if ("phone"      in b) data.phone      = b.phone      === null ? null : String(b.phone ?? "");
  if ("address"    in b) data.address    = b.address    === null ? null : String(b.address ?? "");
  if ("zip"        in b) data.zip        = b.zip        === null ? null : String(b.zip ?? "");
  if ("email"      in b) data.email      = b.email      === null ? null : String(b.email ?? "");
  if ("bankName"   in b) data.bankName   = b.bankName   === null ? null : String(b.bankName ?? "");
  if ("bankAccount"in b) data.bankAccount= b.bankAccount=== null ? null : String(b.bankAccount ?? "");
  const s = await prisma.supplier.create({ data });
  return NextResponse.json({ id: s.id }, { status: 201 });
}