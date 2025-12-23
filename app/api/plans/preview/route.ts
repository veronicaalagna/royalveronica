import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Calcula cuota con interes mensual (interesBps/10000)
function french(amount: number, n: number, rateMonthly: number) {
  if (n <= 0) return { installment: amount, schedule: [{ n:1, principal: amount, interest: 0, balance: 0 }] };
  if (rateMonthly <= 0) {
    const inst = Math.round(amount / n);
    let balance = amount;
    const schedule = Array.from({length:n}).map((_,i) => {
      const principal = i === n-1 ? balance : inst;
      balance = Math.max(0, balance - principal);
      return { n:i+1, principal, interest: 0, balance };
    });
    return { installment: inst, schedule };
  }
  const r = rateMonthly;
  const inst = Math.round(amount * (r * Math.pow(1+r, n)) / (Math.pow(1+r, n) - 1));
  let balance = amount;
  const schedule = Array.from({length:n}).map((_,i) => {
    const interest = Math.round(balance * r);
    const principal = i === n-1 ? balance : inst - interest;
    balance = Math.max(0, balance - principal);
    return { n:i+1, principal, interest, balance };
  });
  return { installment: inst, schedule };
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  let amount = Math.max(0, Number(b.amount || 0));
  const planId = b.planId ? String(b.planId) : null;
  let installments = Number(b.installments || 0);
  let interestBps = Number(b.interestBps || 0);
  let minDownPctBps = Number(b.minDownPctBps || 0);

  if (planId) {
    const p = await prisma.financingPlan.findUnique({ where: { id: planId } });
    if (!p) return NextResponse.json({ error: "Plan no encontrado" }, { status: 404 });
    installments = p.installments; interestBps = p.interestBps; minDownPctBps = p.minDownPctBps;
  }
  const minDown = Math.round(amount * (minDownPctBps/10000));
  const financed = Math.max(0, amount - minDown);
  const monthlyRate = (interestBps/10000)/12;
  const { installment, schedule } = french(financed, installments, monthlyRate);
  const totalInterest = schedule.reduce((a,x)=>a+x.interest,0);
  const totalToPay = schedule.reduce((a,x)=>a+x.principal+x.interest,0);

  return NextResponse.json({
    input: { amount, installments, interestBps, minDownPctBps, minDown, financed },
    output: { installment, totalInterest, totalToPay, schedule }
  });
}