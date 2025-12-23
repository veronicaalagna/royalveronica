// app/api/sellers/[id]/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type ParamsPromise = Promise<{ id: string }>;

function shapeSeller(s: {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  commissionBps: number | null;
  distributorId: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: s.id,
    fullName: s.fullName,
    phone: s.phone ?? null,
    email: s.email ?? null,
    commissionBps: Number(s.commissionBps ?? 0),
    distributorId: s.distributorId ?? null,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

// GET /api/sellers/[id]
export async function GET(_req: Request, ctx: { params: ParamsPromise }) {
  try {
    const { id } = await ctx.params;

    const seller = await prisma.seller.findUnique({ where: { id } });
    if (!seller) {
      return NextResponse.json({ error: "Vendedor no encontrado" }, { status: 404 });
    }
    return NextResponse.json(shapeSeller(seller));
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error al obtener vendedor";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// PUT /api/sellers/[id]
export async function PUT(req: Request, ctx: { params: ParamsPromise }) {
  try {
    const { id } = await ctx.params;

    const body = await req.json();
    const fullName = String(body.fullName || "").trim();
    if (!fullName) {
      return NextResponse.json({ error: "El nombre es obligatorio." }, { status: 400 });
    }

    const commissionBpsRaw = Number(body.commissionBps ?? 0);
    const commissionBps =
      Number.isFinite(commissionBpsRaw) && commissionBpsRaw >= 0
        ? Math.floor(commissionBpsRaw)
        : 0;

    const distributorId =
      body.distributorId === "" || body.distributorId == null
        ? null
        : String(body.distributorId);

    const updated = await prisma.seller.update({
      where: { id },
      data: {
        fullName,
        phone: body.phone ? String(body.phone) : null,
        email: body.email ? String(body.email) : null,
        commissionBps,
        distributorId,
      },
    });

    return NextResponse.json(shapeSeller(updated));
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "No se pudo actualizar el vendedor";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// DELETE /api/sellers/[id]
export async function DELETE(_req: Request, ctx: { params: ParamsPromise }) {
  try {
    const { id } = await ctx.params;

    // Si tenés relaciones que bloquean el delete (FK), acá puede fallar.
    // En ese caso, te devuelvo el mensaje para ver qué relación hay que manejar.
    await prisma.seller.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "No se pudo eliminar el vendedor";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
