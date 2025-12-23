import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const amount = Number(body.amount ?? 0);
    const note = (body.note ?? "") as string;

    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    if (!Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
    }

    const updated = await prisma.orderPayment.update({
      where: { id },
      data: { amount, note },
    });

    return NextResponse.json({ ok: true, payment: updated });
  } catch (err: any) {
    console.error("order-payments.PATCH error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await prisma.orderPayment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("order-payments.DELETE error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}