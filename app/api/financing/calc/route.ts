import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const bpsToPct = (bps: number | null | undefined) => Number(bps || 0) / 100;
const n = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function buildSchedule(total: number, installments: number, graceDays: number) {
  const ins = Math.max(1, installments || 1);
  const per = Math.floor(total / ins);
  const out: { number: number; dueDate: string; amount: number }[] = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (graceDays > 0) start.setDate(start.getDate() + graceDays); // 30 días de gracia

  for (let i = 1; i <= ins; i++) {
    const d = new Date(start);
    d.setMonth(d.getMonth() + (i - 1)); // << primera cuota = start (30 días), luego mensuales
    out.push({ number: i, dueDate: d.toISOString(), amount: per });
  }
  const diff = total - out.reduce((a, it) => a + it.amount, 0);
  if (diff !== 0) out[out.length - 1].amount += diff;
  return out;
}

/**
 * GET /api/financing/calc
 * mode: CASH | OWN_FIN | CARD | BANK_FIN
 * planId: requerido si mode != CASH
 * orderId o subtotal/discount/down/coinpay
 * Regla base: subtotal - discount - down - coinpay
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get("mode") || "CASH") as "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";
    const planId = searchParams.get("planId");
    const orderId = searchParams.get("orderId");
    const graceDays = n(searchParams.get("graceDays") ?? 0);

    // fallback si no hay orderId
    let subtotal = n(searchParams.get("subtotal") ?? searchParams.get("total") ?? 0);
    let discount = n(searchParams.get("discount") ?? 0);
    let down     = n(searchParams.get("down") ?? searchParams.get("downPayment") ?? 0);
    let coinpay  = n(searchParams.get("coinpay") ?? 0);

    if (orderId) {
      const ord: any = await prisma.purchaseOrder.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!ord) return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
      subtotal = (ord.items || []).reduce((a: number, it: any) => a + n(it.qty) * n(it.unitPrice), 0);
      discount = n(ord.discount ?? 0);
      down     = n(ord.downPayment ?? down);
      coinpay  = n((ord as any).coinpayAdvance ?? (ord as any).coinpay ?? coinpay);
    }

    const base = Math.max(0, subtotal - discount - down - coinpay);

    if (mode === "CASH") {
      const total = base;
      return NextResponse.json({
        ok: true, mode,
        breakdown: { subtotal, discount, down, coinpay, baseInteres: base },
        plan: null, months: 0, interestPct: 0,
        total, installments: buildSchedule(total, 1, graceDays),
      });
    }

    if (!planId) return NextResponse.json({ error: "Falta planId para este modo" }, { status: 400 });

    const plan = await prisma.financingPlan.findUnique({ where: { id: planId } });
    if (!plan) return NextResponse.json({ error: "Plan no encontrado" }, { status: 404 });

    const months = plan.installments ?? 0;
    const interestPct = bpsToPct(plan.interestBps);
    const minDownPct  = bpsToPct(plan.minDownPctBps || 0);

    const minDownSuggested = Math.round(subtotal * (minDownPct / 100));
    const downOk = down >= minDownSuggested;

    const total = Math.round(base * (1 + interestPct / 100));
    const installments = buildSchedule(total, Math.max(1, months), graceDays);

    return NextResponse.json({
      ok: true, mode,
      breakdown: { subtotal, discount, down, coinpay, baseInteres: base },
      plan: { id: plan.id, name: plan.name, months, interestPct, minDownPct },
      minDownSuggested, downOk, total, installments,
    });
  } catch (e: any) {
    return NextResponse.json({ error: "No se pudo calcular", detail: String(e?.message || e) }, { status: 500 });
  }
}