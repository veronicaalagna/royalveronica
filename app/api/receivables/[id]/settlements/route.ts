// app/api/receivables/[id]/settlements/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

function asCents(n: number) { return Math.round(Number(n || 0)); }

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const receivableId = params.id;
    const body = await req.json();

    const rcv = await prisma.bankReceivable.findUnique({ where: { id: receivableId } });
    if (!rcv) return NextResponse.json({ error: "No existe receivable" }, { status: 404 });

    const creditedAmount = asCents(body.creditedAmount);
    const bankFeeAmount  = asCents(body.bankFeeAmount);
    const bankInterest   = asCents(body.bankInterest);
    const bankAccountId  = body.bankAccountId ?? null;

    await prisma.$transaction(async (tx) => {
      await tx.bankSettlement.create({
        data: {
          receivableId,
          bankAccountId,
          creditedAmount,
          bankFeeAmount,
          bankInterest,
          note: body.note ?? null,
          creditedAt: body.creditedAt ? new Date(body.creditedAt) : new Date(),
        },
      });

      const agg = await tx.bankSettlement.aggregate({
        where: { receivableId },
        _sum: { creditedAmount: true },
      });

      const totalNet = agg._sum.creditedAmount ?? 0;
      await tx.bankReceivable.update({
        where: { id: receivableId },
        data: {
          settledNet: totalNet,
          status:
            totalNet >= rcv.grossAmount
              ? "SETTLED"
              : totalNet > 0
              ? "PARTIALLY_SETTLED"
              : "PENDING",
        },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error" }, { status: 500 });
  }
}
