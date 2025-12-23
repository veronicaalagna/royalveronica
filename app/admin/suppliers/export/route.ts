import { prisma } from "@/lib/prisma";

function csvEscape(s: any){
  const v = String(s ?? "");
  if (v.includes(",") || v.includes("\n") || v.includes("\"")) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

function invItemAmount(it:any){
  const unit = Number(it.unitCostNoVat ?? it.unitPrice ?? 0);
  return unit * Number(it.qty || 0);
}

export async function GET(req: Request){
  const url = new URL(req.url);
  const q = url.searchParams.get("q") || "";

  const where = q
    ? { OR: [
        { name: { contains: q, mode: "insensitive" } },
        { cuit: { contains: q, mode: "insensitive" } },
      ] }
    : undefined;

  const suppliers = await prisma.supplier.findMany({ where, orderBy: { createdAt: "desc" }});
  const supplierIds = suppliers.map(s => s.id);

  const orders = await prisma.purchaseOrder.findMany({
    where: { supplierId: { in: supplierIds } },
    include: {
      items: { include: { product: true } },
      invoices: { include: { items: true } },
    },
  });

  const deposits = await prisma.supplierPayment.findMany({
    where: { supplierId: { in: supplierIds }, NOT: { orderId: null } },
  });

  const ordersBySupplier = new Map<string, any[]>();
  for (const o of orders) {
    const sid = o.supplierId!;
    if (!ordersBySupplier.has(sid)) ordersBySupplier.set(sid, []);
    ordersBySupplier.get(sid)!.push(o);
  }
  const depByOrder = new Map<string, number>();
  for (const d of deposits) {
    if (!d.orderId) continue;
    depByOrder.set(d.orderId, (depByOrder.get(d.orderId) || 0) + d.amount);
  }

  type Row = {
    name: string; cuit?: string|null; bankName?: string|null; bankAccount?: string|null;
    base: number; coinpay: number; deposits: number; outstanding: number;
  };
  const rows: Row[] = suppliers.map(s => {
    let base=0, coinpay=0, deposits=0, outstanding=0;
    const list = ordersBySupplier.get(s.id) || [];
    for (const o of list) {
      const invTotal = o.invoices.reduce((a:any, inv:any)=> a + inv.items.reduce((ai:any,it:any)=> ai + invItemAmount(it), 0), 0);
      const b = invTotal > 0
        ? invTotal
        : o.items.reduce((a:any,it:any)=> a + (Number(it.qty||0) * Number(it.product?.costNoVat || 0)), 0);
      const cp = Number(o.coinpayAdvance || 0);
      const deps = depByOrder.get(o.id) || 0;
      base += b; coinpay += cp; deposits += deps;

      if (String(o.paymentMode || "") !== "BANK_FIN") {
        outstanding += Math.max(0, b - cp - deps);
      }
    }
    return {
      name: s.name, cuit: s.cuit, bankName: s.bankName, bankAccount: s.bankAccount,
      base, coinpay, deposits, outstanding
    };
  });

  let csv = "Proveedor,CUIT,Banco,Cuenta,Base,Coinpay,Depositos,Pendiente\n";
  for (const r of rows) {
    csv += [
      csvEscape(r.name),
      csvEscape(r.cuit || ""),
      csvEscape(r.bankName || ""),
      csvEscape(r.bankAccount || ""),
      r.base, r.coinpay, r.deposits, r.outstanding
    ].join(",") + "\n";
  }

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"proveedores.csv\"",
      "Cache-Control": "no-store",
    }
  });
}