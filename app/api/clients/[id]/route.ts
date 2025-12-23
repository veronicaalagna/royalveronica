import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await prisma.client.findUnique({ where: { id } });
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    id: c.id,
    name: c.fullName,
    phone: c.phone,
    documentNo: c.documentNo,
    email: c.email,
    address: c.address,
    zip: c.zip,
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const data: any = {};
  if (typeof b.name === "string" || typeof b.fullName === "string") data.fullName = String(b.name ?? b.fullName).trim();
  if ("phone"      in b) data.phone      = b.phone      === null ? null : String(b.phone ?? "");
  if ("documentNo" in b) data.documentNo = b.documentNo === null ? null : String(b.documentNo ?? "");
  if ("email"      in b) data.email      = b.email      === null ? null : String(b.email ?? "");
  if ("address"    in b) data.address    = b.address    === null ? null : String(b.address ?? "");
  if ("zip"        in b) data.zip        = b.zip        === null ? null : String(b.zip ?? "");

  const u = await prisma.client.update({ where: { id }, data });
  return NextResponse.json({
    id: u.id,
    name: u.fullName,
    phone: u.phone,
    documentNo: u.documentNo,
    email: u.email,
    address: u.address,
    zip: u.zip,
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.client.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}