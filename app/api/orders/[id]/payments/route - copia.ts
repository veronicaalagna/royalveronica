import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const payments = await prisma.orderPayment.findMany({
      where: { orderId: id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(payments);
  } catch (e:any) {
    return NextResponse.json({ error: e.message || "error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const body = await req.json();
    const amount = Number(body?.amount || 0);
    const note = String(body?.note || "");

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
    }

    const created = await prisma.orderPayment.create({
      data: { orderId: id, amount, note },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e:any) {
    return NextResponse.json({ error: e.message || "error" }, { status: 500 });
  }
}