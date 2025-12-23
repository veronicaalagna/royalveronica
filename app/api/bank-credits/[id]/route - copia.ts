import { NextResponse } from "next/server";
import prisma from "@/lib/prisma"; // ajustá el path si usás otro

// GET /api/bank-credits/:id
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const credit = await prisma.bankCredit.findUnique({ where: { id: params.id } });
    if (!credit) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
    return NextResponse.json(credit, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error al leer" }, { status: 500 });
  }
}

// PUT /api/bank-credits/:id  { amount?, note? }
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json().catch(() => ({}));
    const patch: any = {};
    if (body.amount !== undefined) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount)) {
        return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
      }
      patch.amount = Math.round(amount);
    }
    if (body.note !== undefined) {
      patch.note = body.note ? String(body.note) : null;
    }
    const updated = await prisma.bankCredit.update({
      where: { id: params.id },
      data: patch,
      select: { id: true, orderId: true, amount: true, note: true, createdAt: true },
    });
    return NextResponse.json(updated, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "No se pudo actualizar" }, { status: 500 });
  }
}

// DELETE /api/bank-credits/:id
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.bankCredit.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "No se pudo eliminar" }, { status: 500 });
  }
}
