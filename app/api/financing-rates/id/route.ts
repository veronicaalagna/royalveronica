import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

const toInt = (v: any, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : def;
};
const pctToBps = (v: any) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
};
const cleanMode = (v: any) => {
  const s = String(v ?? "").toUpperCase();
  if (["CASH", "CARD", "OWN_FIN", "BANK_FIN"].includes(s)) {
    return s as "CASH" | "CARD" | "OWN_FIN" | "BANK_FIN";
  }
  return null;
};

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const plan = await prisma.financingPlan.findUnique({ where: { id: params.id } });
    if (!plan) return NextResponse.json({ error: "Plan no encontrado" }, { status: 404 });
    return NextResponse.json(plan);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error" }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const raw = await req.json().catch(() => ({}));
    const patch: any = {};

    if (raw.name != null) patch.name = String(raw.name).trim();
    if (raw.mode != null || raw.paymentMode != null) {
      const m = cleanMode(raw.mode ?? raw.paymentMode);
      if (!m) return NextResponse.json({ error: "Modo inválido" }, { status: 400 });
      patch.mode = m;
    }
    if (raw.installments != null || raw.cuotas != null) {
      patch.installments = toInt(raw.installments ?? raw.cuotas);
    }
    if (raw.interestBps != null) patch.interestBps = toInt(raw.interestBps);
    if (patch.interestBps == null && raw.interestPct != null) {
      patch.interestBps = pctToBps(raw.interestPct);
    }
    if (raw.minDownPctBps != null) patch.minDownPctBps = toInt(raw.minDownPctBps);
    if (patch.minDownPctBps == null && raw.minDownPct != null) {
      patch.minDownPctBps = pctToBps(raw.minDownPct);
    }
    if (raw.active != null) patch.active = Boolean(raw.active);

    const updated = await prisma.financingPlan.update({
      where: { id: params.id },
      data: patch,
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    if (e?.code === "P2002") {
      return NextResponse.json(
        { error: "Modo + cuotas duplicado con otro plan" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: e?.message || "No se pudo actualizar" }, { status: 500 });
  }
}

export async function PATCH(req: Request, ctx: any) {
  return PUT(req, ctx);
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.financingPlan.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "No se pudo borrar" }, { status: 500 });
  }
}
