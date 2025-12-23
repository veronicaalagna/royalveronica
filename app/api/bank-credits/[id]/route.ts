// app/api/bank-credits/[id]/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const row = await prisma.bankCredit.findUnique({
      where: { id: params.id },
      select: { id: true, orderId: true, amount: true, note: true, createdAt: true, updatedAt: true },
    });
    if (!row) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    return NextResponse.json(row);
  } catch (err: any) {
    return new NextResponse(JSON.stringify({ error: "No se pudo leer", detail: String(err?.message || err) }), { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json().catch(() => ({}));
    const data: { amount?: number; note?: string | null } = {};
    if (body.amount !== undefined) {
      const n = Number(body.amount);
      if (!Number.isFinite(n)) return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
      data.amount = Math.trunc(n);
    }
    if (body.note !== undefined) data.note = typeof body.note === "string" ? body.note : null;

    const updated = await prisma.bankCredit.update({
      where: { id: params.id },
      data,
      select: { id: true, orderId: true, amount: true, note: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json(updated);
  } catch (err: any) {
    const msg = String(err?.message || err);
    const notFound = /Record to update not found/i.test(msg);
    return new NextResponse(JSON.stringify({ error: notFound ? "No encontrado" : "No se pudo actualizar", detail: msg }), {
      status: notFound ? 404 : 500,
    });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.bankCredit.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    const msg = String(err?.message || err);
    const notFound = /Record to delete does not exist/i.test(msg);
    return new NextResponse(JSON.stringify({ error: notFound ? "No encontrado" : "No se pudo eliminar", detail: msg }), {
      status: notFound ? 404 : 500,
    });
  }
}
