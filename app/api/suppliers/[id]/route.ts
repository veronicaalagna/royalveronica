import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: { id: string } };

// GET /api/suppliers/:id
export async function GET(_req: Request, { params }: Params) {
  try {
    const supplier = await prisma.supplier.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        cuit: true,
        bankName: true,
        bankAccount: true,
        phone: true,
        email: true,
        address: true,
        zip: true,
      },
    });
    if (!supplier) return new NextResponse("Proveedor no encontrado", { status: 404 });
    return NextResponse.json(supplier);
  } catch (e: any) {
    return new NextResponse(e?.message || "Error al leer proveedor", { status: 500 });
  }
}

// PATCH /api/suppliers/:id  -> editar proveedor
export async function PATCH(req: Request, { params }: Params) {
  try {
    const body = await req.json();
    const updated = await prisma.supplier.update({
      where: { id: params.id },
      data: {
        name: body.name != null ? String(body.name) : undefined,
        cuit: body.cuit !== undefined ? (body.cuit ? String(body.cuit) : null) : undefined,
        phone: body.phone !== undefined ? (body.phone ? String(body.phone) : null) : undefined,
        email: body.email !== undefined ? (body.email ? String(body.email) : null) : undefined,
        address: body.address !== undefined ? (body.address ? String(body.address) : null) : undefined,
        zip: body.zip !== undefined ? (body.zip ? String(body.zip) : null) : undefined,
        bankName: body.bankName !== undefined ? (body.bankName ? String(body.bankName) : null) : undefined,
        bankAccount: body.bankAccount !== undefined ? (body.bankAccount ? String(body.bankAccount) : null) : undefined,
      },
      select: {
        id: true,
        name: true,
        cuit: true,
        bankName: true,
        bankAccount: true,
        phone: true,
        email: true,
        address: true,
        zip: true,
      },
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    return new NextResponse(e?.message || "No se pudo actualizar el proveedor", { status: 400 });
  }
}

// DELETE /api/suppliers/:id  -> borrar proveedor
export async function DELETE(_req: Request, { params }: Params) {
  try {
    await prisma.supplier.delete({ where: { id: params.id } });
    return new NextResponse(null, { status: 204 });
  } catch (e: any) {
    // Si falla por FK, Prisma tira P2003 (violación de relación)
    if (e?.code === "P2003") {
      return new NextResponse("No se puede borrar: tiene relaciones (órdenes/pagos/facturas)", { status: 409 });
    }
    return new NextResponse(e?.message || "No se pudo borrar el proveedor", { status: 400 });
  }
}
