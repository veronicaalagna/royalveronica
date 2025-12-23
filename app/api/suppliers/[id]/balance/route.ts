// /app/api/suppliers/[id]/balance/route.ts
import { NextResponse } from "next/server";
import { getSupplierBalanceCents, getSupplierInvoicesGrossCents, getSupplierPaymentsCents, getCoinpayAdvancesCents } from "@/lib/accounting";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const supplierId = params.id;
    const [gross, paid, coinpay] = await Promise.all([
      getSupplierInvoicesGrossCents(supplierId),
      getSupplierPaymentsCents(supplierId),
      getCoinpayAdvancesCents(supplierId),
    ]);
    const balance = gross - (paid + coinpay);

    return NextResponse.json({
      supplierId,
      invoicesGrossCents: gross,
      paymentsCents: paid,
      coinpayCents: coinpay,
      balanceCents: balance,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error balance proveedor" }, { status: 500 });
  }
}
