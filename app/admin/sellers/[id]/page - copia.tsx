import { prisma } from "@/lib/prisma";
import ClientPanel from "./ClientPanel";
import Link from "next/link";

export const dynamic = "force-dynamic";

function pesos(n:number){
  return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(n||0);
}

export default async function SellerDetail({ params }:{ params: Promise<{ id: string }>}) {
  const { id } = await params;

  const seller = await prisma.seller.findUnique({
    where: { id },
    select: { id:true, fullName:true, commissionBps:true }
  });
  if (!seller) {
    return <main style={{ padding:16 }}><h1>Vendedor no encontrado</h1>
<div style={{display:"flex",gap:8,margin:"8px 0"}}><Link href={"/admin/sellers/" + id + "/edit"} className="btn btn-success">Editar</Link></div></main>;
  }

  const orders = await prisma.purchaseOrder.findMany({
    where: { sellerId: id },
    select: {
      id:true,
      discount:true,
      client: { select: { fullName:true } },
      items: { select: { qty:true, unitPrice:true } },
      commissionPayments: { select: { amount:true } }
    },
    orderBy: { createdAt: "desc" }
  });

  const bps = Number(seller.commissionBps || 0);
  const detail = orders.map(o=>{
    const subtotal = o.items.reduce((acc,it)=> acc + Number(it.unitPrice||0)*Number(it.qty||0), 0);
    const base = subtotal - Number(o.discount||0);                     // <- base correcta
    const commission = Math.max(0, Math.round(base * bps / 10000));    // <- calcula comisión
    const paid = (o.commissionPayments||[]).reduce((a,p)=>a+Number(p.amount||0),0);
    const outstanding = Math.max(0, commission - paid);
    return {
      orderId: o.id,
      clientName: o.client?.fullName || "",
      subtotal, discount: Number(o.discount||0),
      commission, paid, outstanding
    };
  });

  const totalOutstanding = detail.reduce((a,d)=>a+d.outstanding,0);

  // --- ensure we have order codes for the panel ---
const orderIds = Array.from(new Set((orders || []).map((o:any)=> String(o.orderId || o.id || "")).filter(Boolean)));
let ordersWithCode:any[] = orders || [];
if (orderIds.length) {
  const codes = await prisma.purchaseOrder.findMany({
    where: { id: { in: orderIds } },
    select: { id: true, code: true }
  });
  const codeById = new Map(codes.map(x => [x.id, x.code]));
  ordersWithCode = (orders || []).map((o:any)=>({
    ...o,
    orderCode: o.orderCode ?? (o.order?.code) ?? codeById.get(o.orderId || o.id) ?? o.orderId ?? o.id
  }));
}
// --- end ensure codes ---
return (
    <main style={{ padding:16, maxWidth:1000, margin:"0 auto" }}>
      <h1 style={{ fontSize:22, fontWeight:700, marginBottom:8 }}>{seller.fullName}</h1>
      <div style={{ opacity:0.8, marginBottom:12 }}>Comisión: {(bps/100).toFixed(2)}%</div>

      <div className="card" style={{ padding:12, overflowX:"auto", marginBottom:12 }}>
        <table className="table">
<colgroup>
  <col style={{width:120}} />            
  <col />                                
  <col style={{width:120}} />            
  <col style={{width:140}} />            
  <col style={{width:140}} />            
  <col style={{width:140}} />            
  <col style={{width:110}} />            
</colgroup>

          <thead>
            <tr>
              <th>Orden</th><th>Cliente</th>
              <th style={{textAlign:"right"}}>Base (Subt.-Desc.)</th>
              <th style={{textAlign:"right"}}>Comisión</th>
              <th style={{textAlign:"right"}}>Pagado</th>
              <th style={{textAlign:"right"}}>Pendiente</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {detail.map(d=>(
              <tr key={d.orderId}>
                <td>{d.orderId}</td>
                <td>{d.clientName}</td>
                <td style={{textAlign:"right"}}>{pesos(d.subtotal - d.discount)}</td>
                <td style={{textAlign:"right"}}>{pesos(d.commission)}</td>
                <td style={{textAlign:"right"}}>{pesos(d.paid)}</td>
                <td style={{textAlign:"right", fontWeight:700}}>{pesos(d.outstanding)}</td>
                <td><a href={`/admin/orders/${d.orderId}`} className="btn btn-secondary">Ver</a></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}></td>
              <td style={{textAlign:"right", fontWeight:700}}>{pesos(totalOutstanding)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <ClientPanel
        sellerId={seller.id}
        orders={detail.map(d=>({ orderId: d.orderId, clientName: d.clientName, outstanding: d.outstanding }))}
        payments={[]}
      />
    </main>
  );
}