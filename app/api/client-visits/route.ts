// app/api/client-visits/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/client-visits?clientId=...
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json(
        { error: "Falta clientId" },
        { status: 400 }
      );
    }

    const items = await prisma.clientVisit.findMany({
      where: { clientId },
      orderBy: { visitedAt: "desc" },
    });

    return NextResponse.json({ items });
  } catch (err: any) {
    console.error("GET /api/client-visits error:", err);
    return NextResponse.json(
      { error: err?.message || "Error interno" },
      { status: 500 }
    );
  }
}

// POST /api/client-visits
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      clientId,
      sellerId = null,
      visitedAt = new Date().toISOString(),
      purchased = false,
      purchaseNotes = null,
      noBuyReason = null,
      nextVisitAt = null,
      nextNotes = null,
    } = body || {};

    if (!clientId) {
      return NextResponse.json(
        { error: "Falta clientId" },
        { status: 400 }
      );
    }

    const created = await prisma.clientVisit.create({
      data: {
        clientId: String(clientId),
        sellerId: sellerId ? String(sellerId) : null,
        visitedAt: visitedAt ? new Date(visitedAt) : undefined,
        purchased: Boolean(purchased),
        purchaseNotes: purchaseNotes ?? null,
        noBuyReason: purchased ? null : (noBuyReason ?? null),
        nextVisitAt: nextVisitAt ? new Date(nextVisitAt) : null,
        nextNotes: nextNotes ?? null,
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/client-visits error:", err);
    return NextResponse.json(
      { error: err?.message || "Error interno" },
      { status: 500 }
    );
  }
}
