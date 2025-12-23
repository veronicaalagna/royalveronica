import { NextRequest, NextResponse } from "next/server";
import prismaDefault, { prisma as prismaNamed } from "@/lib/prisma";

// Usa la instancia que exista (según tu lib/prisma.ts)
const prisma = (prismaNamed ?? prismaDefault) as typeof prismaNamed;

function badRequest(msg: string, extra: any = {}) {
  return NextResponse.json({ ok: false, error: msg, ...extra }, { status: 400 });
}

function serverError(e: unknown, fallback = "Error del servidor") {
  const msg = e instanceof Error ? e.message : String(e);
  return NextResponse.json({ ok: false, error: fallback, detail: msg }, { status: 500 });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") as
      | "CASH"
      | "OWN_FIN"
      | "CARD"
      | "BANK_FIN"
      | null;

    const where = mode ? { mode } : {};
    const plans = await prisma.financingPlan.findMany({
      where,
      orderBy: [{ mode: "asc" }, { installments: "asc" }],
    });

    return NextResponse.json(plans);
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const mode = body.mode as "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";
    const name = String(body.name ?? "").trim();
    const installments = Number(body.installments ?? 0);
    const interestBps = Number(body.interestBps ?? 0);
    const minDownPctBps = Number(body.minDownPctBps ?? 0);
    const active = Boolean(body.active ?? true);

    if (!mode) return badRequest("Falta 'mode'");
    if (!name) return badRequest("Falta 'name'");
    if (!Number.isFinite(installments) || installments < 1)
      return badRequest("'installments' debe ser >= 1");
    if (!Number.isFinite(interestBps) || interestBps < 0)
      return badRequest("'interestBps' inválido");
    if (!Number.isFinite(minDownPctBps) || minDownPctBps < 0)
      return badRequest("'minDownPctBps' inválido");

    try {
      const plan = await prisma.financingPlan.create({
        data: { mode, name, installments, interestBps, minDownPctBps, active },
      });
      return NextResponse.json({ ok: true, plan });
    } catch (e: any) {
      // Unique constraint (mode + installments)
      if (e?.code === "P2002") {
        return badRequest(
          "Ya existe un plan para ese 'mode' con la misma cantidad de 'installments'.",
          { code: "UNIQUE_CONSTRAINT" }
        );
      }
      throw e;
    }
  } catch (e) {
    return serverError(e, "No se pudo crear el plan");
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return badRequest("Falta 'id' en query");

    const body = await req.json().catch(() => ({}));

    const data: any = {};
    if (body.mode) data.mode = body.mode;
    if (typeof body.name === "string") data.name = String(body.name).trim();
    if (body.installments != null) {
      const v = Number(body.installments);
      if (!Number.isFinite(v) || v < 1) return badRequest("'installments' inválido");
      data.installments = v;
    }
    if (body.interestBps != null) {
      const v = Number(body.interestBps);
      if (!Number.isFinite(v) || v < 0) return badRequest("'interestBps' inválido");
      data.interestBps = v;
    }
    if (body.minDownPctBps != null) {
      const v = Number(body.minDownPctBps);
      if (!Number.isFinite(v) || v < 0) return badRequest("'minDownPctBps' inválido");
      data.minDownPctBps = v;
    }
    if (body.active != null) data.active = Boolean(body.active);

    try {
      const plan = await prisma.financingPlan.update({
        where: { id },
        data,
      });
      return NextResponse.json({ ok: true, plan });
    } catch (e: any) {
      if (e?.code === "P2002") {
        return badRequest(
          "Ya existe otro plan con ese 'mode' y 'installments'.",
          { code: "UNIQUE_CONSTRAINT" }
        );
      }
      if (e?.code === "P2025") {
        return badRequest("No existe el plan a actualizar");
      }
      throw e;
    }
  } catch (e) {
    return serverError(e, "No se pudo actualizar el plan");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return badRequest("Falta 'id' en query");

    try {
      await prisma.financingPlan.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    } catch (e: any) {
      if (e?.code === "P2025") {
        return badRequest("No existe el plan a eliminar");
      }
      // Si hay órdenes asociadas puede fallar por FK:
      if (e?.code === "P2003") {
        return badRequest(
          "No se puede borrar: el plan está asociado a una o más órdenes.",
          { code: "FK_CONSTRAINT" }
        );
      }
      throw e;
    }
  } catch (e) {
    return serverError(e, "No se pudo eliminar el plan");
  }
}
