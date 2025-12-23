import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// % ↔ bps
const pctToBps = (pct: number) => Math.round((Number(pct) || 0) * 100);
const bpsToPct = (bps: number | null | undefined) => (Number(bps || 0) / 100);

export async function GET() {
  const rows = await prisma.seller.findMany({ orderBy: { createdAt: "desc" } });
  const data = rows.map(s => ({
    id: s.id,
    name: s.fullName,
    phone: s.phone ?? null,
    email: s.email ?? null,
    commissionPct: bpsToPct(s.commissionBps),
  }));
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const ct = req.headers.get("content-type") || "";
  const body = ct.includes("application/json")
    ? await req.json()
    : Object.fromEntries((await req.formData()).entries());

  const fullName = String(body.fullName ?? body.name ?? "").trim();
  if (!fullName) return NextResponse.json({ ok: false, error: "Nombre requerido" }, { status: 400 });

  const commissionBps =
    typeof body.commissionBps !== "undefined"
      ? Number(body.commissionBps)
      : pctToBps(Number(body.commissionPct ?? 0));

  const created = await prisma.seller.create({
    data: {
      fullName,
      phone: body.phone ? String(body.phone) : null,
      email: body.email ? String(body.email) : null,
      commissionBps,
    },
  });

  return NextResponse.json({
    ok: true,
    seller: {
      id: created.id,
      name: created.fullName,
      phone: created.phone,
      email: created.email,
      commissionPct: bpsToPct(created.commissionBps),
    },
  }, { status: 201 });
}