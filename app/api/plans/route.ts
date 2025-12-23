import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const plans = await prisma.financingPlan.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(plans);
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim();
  const installments  = Number(b.installments || 0) | 0;
  const interestBps   = Number(b.interestBps || 0) | 0;
  const minDownPctBps = Number(b.minDownPctBps || 0) | 0;
  const active = Boolean(b.active ?? true);

  if (!name || installments <= 0) {
    return NextResponse.json({ error: "name e installments (>0) requeridos" }, { status: 400 });
  }
  const created = await prisma.financingPlan.create({ data: { name, installments, interestBps, minDownPctBps, active } });
  return NextResponse.json(created, { status: 201 });
}