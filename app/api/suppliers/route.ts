import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    // 1) Intento normal
    const suppliers = await prisma.supplier.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        cuit: true,
        bankName: true,
        bankAccount: true,
        phone: true,
        email: true,
      },
    });

    if (suppliers.length > 0) {
      return NextResponse.json(suppliers);
    }

    // 2) Fallback: recolectar proveedores desde órdenes (por si hay órdenes con supplierId)
    const ordersWithSupplier = await prisma.order.findMany({
      where: { supplierId: { not: null } },
      select: {
        supplier: {
          select: {
            id: true,
            name: true,
            cuit: true,
            bankName: true,
            bankAccount: true,
            phone: true,
            email: true,
          },
        },
      },
    });

    const unique = new Map<string, any>();
    for (const o of ordersWithSupplier) {
      if (o.supplier) unique.set(o.supplier.id, o.supplier);
    }

    return NextResponse.json(Array.from(unique.values()));
  } catch (e: any) {
    return new NextResponse(
      e?.message || "Error al listar proveedores",
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (!body?.name || String(body.name).trim() === "") {
      return new NextResponse("Falta el nombre", { status: 400 });
    }

    const created = await prisma.supplier.create({
      data: {
        name: String(body.name),
        cuit: body.cuit ? String(body.cuit) : null,
        phone: body.phone ? String(body.phone) : null,
        email: body.email ? String(body.email) : null,
        address: body.address ? String(body.address) : null,
        zip: body.zip ? String(body.zip) : null,
        bankName: body.bankName ? String(body.bankName) : null,
        bankAccount: body.bankAccount ? String(body.bankAccount) : null,
      },
      select: {
        id: true,
        name: true,
        cuit: true,
        bankName: true,
        bankAccount: true,
        phone: true,
        email: true,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return new NextResponse(
      e?.message || "No se pudo crear el proveedor",
      { status: 400 }
    );
  }
}
