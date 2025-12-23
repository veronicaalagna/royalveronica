import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const rows = await prisma.client.findMany({ orderBy: { createdAt: "desc" }});
  return NextResponse.json(rows.map(c => ({
    id: c.id,
    name: c.fullName,
    phone: c.phone,
    documentNo: c.documentNo,
    email: c.email,
    address: c.address,
    zip: c.zip,
  })));
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name ?? b.fullName ?? "").trim();
  if (!name) return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });

  const data: any = { fullName: name };
  if ("phone"      in b) data.phone      = b.phone      === null ? null : String(b.phone ?? "");
  if ("documentNo" in b) data.documentNo = b.documentNo === null ? null : String(b.documentNo ?? "");
  if ("email"      in b) data.email      = b.email      === null ? null : String(b.email ?? "");
  if ("address"    in b) data.address    = b.address    === null ? null : String(b.address ?? "");
  if ("zip"        in b) data.zip        = b.zip        === null ? null : String(b.zip ?? "");

  const c = await prisma.client.create({ data });
  return NextResponse.json({ id: c.id }, { status: 201 });
}