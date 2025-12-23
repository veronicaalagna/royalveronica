import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function notFound() {
  return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
}

async function readJson(req: Request) {
  try {
    const json = await req.json();
    const patch: any = {};

    if (json?.name !== undefined) {
      const v = String(json.name).trim();
      if (!v) return { error: "El nombre no puede ser vacío" };
      patch.name = v;
    }
    if (json?.cuit !== undefined) {
      const v = String(json.cuit).trim();
      patch.cuit = v === "" ? null : v;
    }
    if (json?.bankName !== undefined) {
      const v = String(json.bankName).trim();
      patch.bankName = v === "" ? null : v;
    }
    if (json?.bankAccount !== undefined) {
      const v = String(json.bankAccount).trim();
      patch.bankAccount = v === "" ? null : v;
    }
    return { patch };
  } catch {
    return { error: "Body inválido" };
  }
}

/** GET /api/suppliers/:id -> detalle */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  try {
    const supplier = await prisma.supplier.findUnique({
      where: { id: params.id },
      select: { id: true, name: true, cuit: true, bankName: true, bankAccount: true, createdAt: true, updatedAt: true },
    });
    if (!supplier) return notFound();
    return NextResponse.json(supplier, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "No se pudo obtener el proveedor" }, { status: 500 });
  }
}

/** PUT /api/suppliers/:id -> reemplazo completo (requiere name) */
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json().catch(() => ({}));
    const name = String(body?.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });

    const updated = await prisma.supplier.update({
      where: { id: params.id },
      data: {
        name,
        cuit: body?.cuit != null && String(body.cuit).trim() !== "" ? String(body.cuit).trim() : null,
        bankName: body?.bankName != null && String(body.bankName).trim() !== "" ? String(body.bankName).trim() : null,
        bankAccount: body?.bankAccount != null && String(body.bankAccount).trim() !== "" ? String(body.bankAccount).trim() : null,
      },
      select: { id: true, name: true, cuit: true, bankName: true, bankAccount: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json(updated, { status: 200 });
  } catch (e: any) {
    if (String(e?.code || "").includes("P2025")) return notFound();
    return NextResponse.json({ error: e?.message ?? "No se pudo actualizar el proveedor" }, { status: 500 });
  }
}

/** PATCH /api/suppliers/:id -> actualización parcial */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const { patch, error } = await readJson(req);
    if (error) return NextResponse.json({ error }, { status: 400 });
    if (!patch || Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "Nada para actualizar" }, { status: 400 });
    }

    const updated = await prisma.supplier.update({
      where: { id: params.id },
      data: patch,
      select: { id: true, name: true, cuit: true, bankName: true, bankAccount: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json(updated, { status: 200 });
  } catch (e: any) {
    if (String(e?.code || "").includes("P2025")) return notFound();
    return NextResponse.json({ error: e?.message ?? "No se pudo actualizar el proveedor" }, { status: 500 });
  }
}

/** DELETE /api/suppliers/:id -> elimina */
export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.supplier.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (e: any) {
    if (String(e?.code || "").includes("P2025")) return notFound();
    return NextResponse.json({ error: e?.message ?? "No se pudo eliminar el proveedor" }, { status: 500 });
  }
}

/** (opcional) OPTIONS */
export async function OPTIONS() {
  return NextResponse.json({}, { status: 200 });
}
