import { prisma } from "@/lib/prisma";
import Link from "next/link";

function money(cents: number){ return new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format((Number(cents||0))/100); }
function yyyymmdd(d: Date){ return d.toISOString().slice(0,10); }

type SP = { mode?: "cash"|"card"|"own_fin"; from?: string; to?: string };

export default async function BillingPage({ searchParams }: { searchParams?: SP }) {
  const mode = (searchParams?.mode || "cash") as "cash"|"card"|"own_fin";
  const now = new Date();
  const firstDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()+1, 1));
  const lastDay = new Date(nextMonth.getTime() - 86400000);

  const from = searchParams?.from ? new Date(searchParams.from+"T00:00:00.000Z") : firstDay;
  const to   = searchParams?.to   ? new Date(searchParams.to  +"T23:59:59.999Z") : lastDay;

  const orders = await prisma.purchaseOrder.findMany({
    where: { createdAt: { gte: from, lte: to } },
    orderBy: { createdAt: "asc" },
    include: {
      client: { select: { fullName: true } },
      items:  { select: { qty: true, unitPrice: true } },
    },
  });

  const orderIds = orders.map(o => o.id);
  const invoices = orderIds.length ? await prisma.invoice.findMany({
    where: { orderId: { in: orderIds } },
    select: { id:true, orderId:true, amountGrossCents:true },
  }) : [];

  const invSumByOrder = new Map<string, number>();
  for (const iv of invoices) {
    invSumByOrder.set(iv.orderId, (invSumByOrder.get(iv.orderId) || 0) + Number(iv.amountGrossCents||0));
  }

  const rows = orders.map(o => {
    const subtotal = o.items.reduce((acc, it) => acc + (Number(it.unitPrice||0) * Number(it.qty||0)), 0);
    const discount = Number((o as any).discountCents || 0);
    const importe  = Math.max(0, subtotal - discount);

    const totalCentsMaybe = (o as any).totalCents;
    const interesesCobrados = (typeof totalCentsMaybe === "number")
      ? Math.max(0, Number(totalCentsMaybe) - importe)
      : 0;

    const factProv = invSumByOrder.get(o.id) || 0;

    let sugerido = 0;
    if (mode === "cash") {
      // Efectivo: sumatoria facturas proveedor + 10%
      sugerido = Math.round(factProv * 1.10);
    } else if (mode === "card") {
      // Tarjeta: (Subt.-Desc.) + Intereses cobrados
      sugerido = importe + interesesCobrados;
    } else { // own_fin
      // Financiado empresa: facturas proveedor + 15%
      sugerido = Math.round(factProv * 1.15);
    }

    return {
      id: o.id,
      code: o.code ?? o.id.slice(0,8),
      date: o.createdAt as unknown as Date,
      client: o.client?.fullName ?? "-",
      importe,
      interesesCobrados,
      factProv,
      sugerido,
    };
  });

  const total = rows.reduce((a,r)=>a+r.sugerido,0);

  return (
    <main className="container" style={{ padding: 16 }}>
      <div className="toolbar" style={{ display: "flex", alignItems:"center", gap:8, marginBottom:12 }}>
        <Link href="/admin" className="btn btn-secondary">← Menu</Link>
        <h1 style={{ fontSize:22, fontWeight:700, margin:0 }}>Facturación</h1>

        <form method="get" style={{ marginLeft:"auto", display:"flex", gap:8 }}>
          <select name="mode" defaultValue={mode} className="input">
            <option value="cash">Efectivo (Σ proveedor + 10%)</option>
            <option value="card">Tarjeta (Subt.-Desc. + Intereses)</option>
            <option value="own_fin">Financiado empresa (Σ proveedor + 15%)</option>
          </select>
          <input type="date" name="from" defaultValue={yyyymmdd(from)} className="input" />
          <input type="date" name="to"   defaultValue={yyyymmdd(to)}   className="input" />
          <button className="btn btn-primary" type="submit">Aplicar</button>
        </form>
      </div>

      <div className="table-wrap card" style={{ overflowX:"auto" }}>
        <table className="table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Fecha</th>
              <th>Cliente</th>
              <th style={{textAlign:"right"}}>Importe (Subt.-Desc.)</th>
              <th style={{textAlign:"right"}}>Intereses cobrados</th>
              <th style={{textAlign:"right"}}>Σ Facturas proveedor</th>
              <th style={{textAlign:"right"}}>Sugerido a facturar</th>
            </tr>
          </thead>
          <tbody>
            {rows.length===0 && <tr><td colSpan={7} style={{textAlign:"center", opacity:0.7, padding:10}}>Sin órdenes en el rango.</td></tr>}
            {rows.map(r=>(
              <tr key={r.id}>
                <td>{r.code}</td>
                <td>{new Date(r.date).toLocaleDateString("es-AR")}</td>
                <td>{r.client}</td>
                <td style={{textAlign:"right"}}>{money(r.importe)}</td>
                <td style={{textAlign:"right"}}>{money(r.interesesCobrados)}</td>
                <td style={{textAlign:"right"}}>{money(r.factProv)}</td>
                <td style={{textAlign:"right", fontWeight:700}}>{money(r.sugerido)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={6} style={{textAlign:"right"}}><strong>Total</strong></td>
              <td style={{textAlign:"right"}}><strong>{money(total)}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </main>
  );
}