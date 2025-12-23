import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Mode = "CASH" | "CARD" | "OWN_FIN" | "BANK_FIN";

function asInt(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}
function asBool(v: any, fallback = true) {
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return fallback;
}
function ok(data: any, init: number = 200) {
  return NextResponse.json(data, { status: init });
}
function bad(msg: string, code: number = 400) {
  return NextResponse.json({ error: msg }, { status: code });
}

/**
 * GET
 * - /api/financing-rates
 * - /api/financing-rates?mode=CARD
 * - /api/financing-rates?id=xxxx
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const mode = searchParams.get("mode") as Mode | null;

  try {
    if (id) {
      const plan = await prisma.financingPlan.findUnique({ where: { id } });
      if (!plan) return bad("Plan no encontrado", 404);
      return ok(plan);
    }

    const where = mode ? { mode } : {};
    const plans = await prisma.financingPlan.findMany({
      where,
      orderBy: [{ mode: "asc" }, { installments: "asc" }],
    });
    return ok(plans);
  } catch (e: any) {
    return bad(e?.message || "Error listando planes", 500);
  }
}

/**
 * POST
 * Crea plan
 * Body esperado:
 * {
 *   mode: "CARD" | "CASH" | "OWN_FIN" | "BANK_FIN",
 *   name?: string,
 *   installments: number,
 *   interestBps: number,       // ej 2500 = 25.00%
 *   minDownPctBps?: number,    // ej 1000 = 10.00%
 *   active?: boolean
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    const mode = String(body.mode || "").toUpperCase() as Mode;
    const installments = asInt(body.installments);
    const interestBps = asInt(body.interestBps);
    const minDownPctBps = asInt(body.minDownPctBps, 0);
    const active = asBool(body.active, true);
    const name = typeof body.name === "string" ? body.name : "";

    if (!mode || !["CASH", "CARD", "OWN_FIN", "BANK_FIN"].includes(mode))
      return bad("mode inválido");
    if (installments <= 0) return bad("installments debe ser > 0");
    if (interestBps < 0) return bad("interestBps no puede ser negativo");

    try {
      const plan = await prisma.financingPlan.create({
        data: { mode, name, installments, interestBps, minDownPctBps, active },
      });
      return ok(plan, 201);
    } catch (err: any) {
      // Prisma P2002: unique constraint failed (@@unique([mode, installments]))
      if (err?.code === "P2002") {
        return bad(
          "Ya existe un plan con ese modo y cantidad de cuotas",
          409
        );
      }
      throw err;
    }
  } catch (e: any) {
    return bad(e?.message || "Error creando plan", 500);
  }
}

/**
 * PUT
 * Actualiza plan por id
 * Body admite los mismos campos de POST (todos opcionales)
 */
export async function PUT(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return bad("Falta id", 400);

  try {
    const body = await req.json().catch(() => ({}));

    const data: any = {};
    if (body.mode) {
      const mode = String(body.mode).toUpperCase();
      if (!["CASH", "CARD", "OWN_FIN", "BANK_FIN"].includes(mode))
        return bad("mode inválido");
      data.mode = mode;
    }
    if (body.name !== undefined) data.name = String(body.name || "");
    if (body.installments !== undefined) data.installments = asInt(body.installments);
    if (body.interestBps !== undefined) data.interestBps = asInt(body.interestBps);
    if (body.minDownPctBps !== undefined) data.minDownPctBps = asInt(body.minDownPctBps);
    if (body.active !== undefined) data.active = asBool(body.active);

    try {
      const updated = await prisma.financingPlan.update({
        where: { id },
        data,
      });
      return ok(updated);
    } catch (err: any) {
      if (err?.code === "P2002") {
        return bad(
          "Ya existe un plan con ese modo y cantidad de cuotas",
          409
        );
      }
      throw err;
    }
  } catch (e: any) {
    return bad(e?.message || "Error actualizando plan", 500);
  }
}

/**
 * DELETE
 * Elimina plan por id
 * (Si preferís desactivar: reemplazá por un update({ active: false }))
 */
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return bad("Falta id", 400);

  try {
    // Variante “borrado real”:
    await prisma.financingPlan.delete({ where: { id } });

    // Variante “soft delete” (comentar la anterior y descomentar esta):
    // const updated = await prisma.financingPlan.update({
    //   where: { id },
    //   data: { active: false },
    // });
    // return ok(updated);

    return ok({ ok: true });
  } catch (e: any) {
    return bad(e?.message || "Error eliminando plan", 500);
  }
}
