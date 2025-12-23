// app/api/receivables/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const rows = await prisma.bankReceivable.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        order: {
          select: { code: true, clientId: true, client: { select: { fullName: true } } },
        },
        settlements: true,
      },
    });
    return NextResponse.json(rows);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error" }, { status: 500 });
  }
}
