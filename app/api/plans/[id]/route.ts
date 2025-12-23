import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await prisma.financingPlan.findUnique({ where: { id } });
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(p);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const data: any = {};
  if ("name" in b) data.name = String(b.name || "");
  if ("installments" in b) data.installments = Number(b.installments) | 0;
  if ("interestBps" in b) data.interestBps = Number(b.interestBps) | 0;
  if ("minDownPctBps" in b) data.minDownPctBps = Number(b.minDownPctBps) | 0;
  if ("active" in b) data.active = Boolean(b.active);
  const u = await prisma.financingPlan.update({ where: { id }, data });
  return NextResponse.json(u);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.financingPlan.delete({ where: { id }});
  return NextResponse.json({ ok:true });
}