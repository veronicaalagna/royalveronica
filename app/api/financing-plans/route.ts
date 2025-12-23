// app/api/financing-plans/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const planId = url.searchParams.get("planId");
  const mode = url.searchParams.get("mode") as
    | "CASH"
    | "CARD"
    | "OWN_FIN"
    | "BANK_FIN"
    | null;
  const installments = url.searchParams.get("installments");
  const active = url.searchParams.get("active");

  // 1) Si me piden un plan puntual (por id)
  if (planId) {
    const plan = await prisma.financingPlan.findUnique({
      where: { id: planId },
      select: {
        id: true,
        name: true,
        mode: true,
        installments: true,
        interestBps: true,
        minDownPctBps: true,
        active: true,
      },
    });
    if (!plan) return NextResponse.json({ plan: null }, { status: 404 });
    return NextResponse.json({ plan });
  }

  // 2) Si me piden por modo+cuotas
  if (mode && installments) {
    const plan = await prisma.financingPlan.findFirst({
      where: { mode, installments: Number(installments), active: true },
      select: {
        id: true,
        name: true,
        mode: true,
        installments: true,
        interestBps: true,
        minDownPctBps: true,
        active: true,
      },
    });
    if (!plan) return NextResponse.json({ plan: null }, { status: 404 });
    return NextResponse.json({ plan });
  }

  // 3) Si piden listado (opcionalmente filtrado por 'active')
  const plans = await prisma.financingPlan.findMany({
    where: active == null ? {} : { active: active !== "0" },
    orderBy: [{ mode: "asc" }, { installments: "asc" }],
    select: {
      id: true,
      name: true,
      mode: true,
      installments: true,
      interestBps: true,
      minDownPctBps: true,
      active: true,
    },
  });

  return NextResponse.json({ plans });
}
