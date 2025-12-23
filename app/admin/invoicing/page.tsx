import { prisma } from "@/lib/prisma";
import Link from "next/link";

function money(n:number){ return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(n||0); }
type DateParams = { from?: string; to?: string };

export default async function InvoicingPage({ searchParams }: { searchParams?: DateParams }){
  const now = new Date();
  const from = searchParams?.from ? new Date(searchParams.from) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to   = searchParams?.to   ? new Date(searchParams.to)   : new Date(now.getFullYear(), now.getMonth()+1, 0, 23,59,59,999);

  const orders = await prisma.purchaseOrder.findMany({
    where: { createdAt: { gte: from, lte: to } },
    include: {
      client: { select: { id:true, fullName:true } },
      items:  { select: { qty:true, unitPrice:true } },
    },
    orderBy: { createdAt: "asc" }
  });
  const orderIds = orders.map(o=>o.id);

  const invoices = await prisma.invoice.findMany({
    where: { orderId: { in: orderIds } },
    include: { items: { select: { qty:true, unitPrice:true } } }
  });
  const invGrossByOrder = new Map<string, number>();
  for (const iv of invoices) {
    const gross = (iv.items||[]).reduce((a, it)=> a + Number(it.unitPrice||0) * Number(it.qty||0), 0);
    invGrossByOrder.set(iv.orderId, (invGrossByOrder.get(iv.orderId)||0) + gross);
  }

  // Pagos del cliente marcados como intereses, si existe el modelo
  let cliPays:any[] = [];
  if ((prisma as any).clientPayment?.findMany) {
    cliPays = await (prisma as any).clientPayment.findMany({
      where: { orderId: { in: orderIds } },
      select: { orderId:true, amount:true, kind:true }
    });
  }
  const cliInterestByOrder = new Map<string, number>();
  for (const p of cliPays) if (String(p.kind||"").toUpperCase().includes("INTEREST"))
    cliInterestByOrder.set(p.orderId, (cliInterestByOrder.get(p.orderId)||0) + Number(p.amount||0));

  function orderSubtotal(o:any){
    return (o.items||[]).reduce((a:any, it:any)=> a + Number(it.unitPrice||0)*Number(it.qty||0), 0);
  }
  function orderDiscount(o:any, subtotal:number){
    const anyo = o as any;
    if (Number.isFinite(anyo.discountCents)) return Number(anyo.discountCents)/100;
    if (Number.isFinite(anyo.discount)) {
      const d = Number(anyo.discount);
      return d <= 1 ? Math.round(subtotal * d) : d;
    }
    if (Number.isFinite(anyo.discountPercent)) return Math.round(subtotal * Number(anyo.discountPercent)/100);
    return 0;
  }
  function payMode(o:any){
    return (o.paymentMode ?? o.paymentMethod ?? o.financingMode ?? "") as string;
  }

  const rows = orders.map(o=>{
    const subtotal = orderSubtotal(o);
    const discount = orderDiscount(o, subtotal);
    const net = Math.max(0, subtotal - discount);
    const mode = String(payMode(o)||"").toUpperCase();
    const isCard = /CARD|TARJ|BANK/.test(mode);
    const isOwn  = /FIN|EMPRESA/.test(mode) && !isCard;
    const isCash = !isCard && !isOwn;

    const supGross = invGrossByOrder.get(o.id)||0;         // suma facturas proveedor (IVA incluido)
    const interestCollected = cliInterestByOrder.get(o.id)||0;

    let suggested = 0;
    let rule = "";
    if (isCash)        { suggested = Math.round(supGross * 1.10); rule = "Efectivo: facturar sumatoria proveedor + 10%"; }
    else if (isCard)   { suggested = Math.max(0, net + interestCollected); rule = "Tarjeta: subtotal-descuento + intereses cobrados"; }
    else /* isOwn */   { suggested = Math.round(supGross * 1.15); rule = "Financiada empresa: sumatoria proveedor + 15%"; }

    return { o, code:o.code||o.id, client:o.client?.fullName||"-", rule, suggested, net, supGross, interestCollected };
  });

  const totals = rows.reduce((t,r)=>({
    suggested: t.suggested + r.suggested,
    net: t.net + r.net,
    supGross: t.supGross + r.supGross,
    interestCollected: t.interestCollected + r.interestCollected,
  }), { suggested:0, net:0, supGross:0, interestCollected:0 });

  const fmtDate = (d?:Date)=> d ? new Date(d).toISOString().slice(0,10) : "";

  return (
    <main className="container">
      <div className="toolbar" style={{display:"flex", gap:8, alignItems:"center"}}>
        <Link href="/admin" className="btn btn-secondary">← Menú</Link>
        <h1 style={{fontSize:22, fontWeight:700, margin:0}}>Facturas a realizar</h1>
        <form method="get" style={{marginLeft:"auto", display:"flex", gap:8}}>
          <input type="date" name="from" defaultValue={fmtDate(from)} className="input" />
          <input type="date" name="to" defaultValue={fmtDate(to)} className="input" />
          <button className="btn btn-primary" type="submit">Filtrar</button>
        </form>
      </div>

      <div className="table-wrap card" style={{marginTop:12}}>
        <table className="table rt">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Cliente</th>
              <th>Regla</th>
              <th style={{textAlign:"right"}}>Subt.-Desc.</th>
              <th style={{textAlign:"right"}}>Fact. proveedor</th>
              <th style={{textAlign:"right"}}>Intereses cobrados</th>
              <th style={{textAlign:"right"}}>Sugerido facturar</th>
              <th style={{textAlign:"right"}}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r=>(
              <tr key={r.o.id}>
                <td data-th="Orden">{r.code}</td>
                <td data-th="Cliente">{r.client}</td>
                <td data-th="Regla">{r.rule}</td>
                <td data-th="Subt.-Desc." style={{textAlign:"right"}}>{money(r.net)}</td>
                <td data-th="Fact. proveedor" style={{textAlign:"right"}}>{money(r.supGross)}</td>
                <td data-th="Intereses cobrados" style={{textAlign:"right"}}>{money(r.interestCollected)}</td>
                <td data-th="Sugerido facturar" style={{textAlign:"right", fontWeight:700}}>{money(r.suggested)}</td>
                <td style={{textAlign:"right"}}>
                  {/* Placeholder de acción para generar la factura al cliente */}
                  <span style={{opacity:0.6}}>—</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3} style={{textAlign:"right"}}>Totales</th>
              <th style={{textAlign:"right"}}>{money(totals.net)}</th>
              <th style={{textAlign:"right"}}>{money(totals.supGross)}</th>
              <th style={{textAlign:"right"}}>{money(totals.interestCollected)}</th>
              <th style={{textAlign:"right"}}>{money(totals.suggested)}</th>
              <th></th>
            </tr>
          </tfoot>
        </table>
      </div>
    </main>
  );
}
