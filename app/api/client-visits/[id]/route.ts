// app/api/client-visits/[id]/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// PUT /api/client-visits/:id
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params?.id;
    if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });

    const body = await req.json();
    const {
      sellerId = null,
      visitedAt,
      purchased,
      purchaseNotes = null,
      noBuyReason = null,
      nextVisitAt = null,
      nextNotes = null,
    } = body || {};

    const updated = await prisma.clientVisit.update({
      where: { id },
      data: {
        sellerId: sellerId ? String(sellerId) : null,
        visitedAt: visitedAt ? new Date(visitedAt) : undefined,
        purchased: typeof purchased === "boolean" ? purchased : undefined,
        purchaseNotes: purchaseNotes ?? null,
        noBuyReason: (typeof purchased === "boolean" && purchased) ? null : (noBuyReason ?? null),
        nextVisitAt: nextVisitAt ? new Date(nextVisitAt) : null,
        nextNotes: nextNotes ?? null,
      },
    });

    return NextResponse.json({ item: updated });
  } catch (err: any) {
    console.error("PUT /api/client-visits/[id] error:", err);
    return NextResponse.json(
      { error: err?.message || "Error interno" },
      { status: 500 }
    );
  }
}

// DELETE /api/client-visits/:id
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const id = params?.id;
    if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });

    await prisma.clientVisit.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("DELETE /api/client-visits/[id] error:", err);
    return NextResponse.json(
      { error: err?.message || "Error interno" },
      { status: 500 }
    );
  }
}
