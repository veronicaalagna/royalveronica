import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const pctToBps = (pct: number) => Math.round((Number(pct) || 0) * 100);
const bpsToPct = (bps: number | null | undefined) => (Number(bps || 0) / 100);

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await prisma.financingPlan.findUnique({ where: { id } });
  if (!p) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  return NextResponse.json({
    ...p,
    interestPct: bpsToPct(p.interestBps),
    minDownPct: bpsToPct(p.minDownPctBps),
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const data: any = {};

  if (typeof b.name === "string") data.name = b.name.trim();
  if ("installments" in b) data.installments = Number(b.installments);
  if ("interestPct" in b) data.interestBps = pctToBps(Number(b.interestPct));
  if ("minDownPct" in b) data.minDownPctBps = pctToBps(Number(b.minDownPct));
  if ("active" in b) data.active = Boolean(b.active);

  const u = await prisma.financingPlan.update({ where: { id }, data });
  return NextResponse.json({
    ...u,
    interestPct: bpsToPct(u.interestBps),
    minDownPct: bpsToPct(u.minDownPctBps),
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await prisma.financingPlan.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e?.code === "P2003") {
      return NextResponse.json({ error: "No se puede eliminar: el plan esta vinculado a ordenes." }, { status: 409 });
    }
    return NextResponse.json({ error: "No se pudo eliminar el plan." }, { status: 500 });
  }
}