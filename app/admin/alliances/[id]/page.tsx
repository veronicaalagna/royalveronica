import AlliancePanel from "./AlliancePanel";
import Link from "next/link";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
async function getBaseUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return process.env.NEXT_PUBLIC_BASE_URL ?? `${proto}://${host}`;
}

async function getData(id: string) {
  const base = await getBaseUrl();
  const r = await fetch(`${base}/api/alliance-commissions?allianceId=${id}`, { cache: "no-store" });
  if (!r.ok) {
    try { return await r.json(); } catch {}
    return { error: `HTTP ${r.status}` };
  }
  return r.json();
}

const money = (n:number) =>
  new Intl.NumberFormat("es-AR", { style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(n || 0);

export default async function AllianceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getData(id);
  if (data?.error) {
    return <main className="container">
  
<h1>Error</h1><p>{String(data.error)}</p></main>;
  }

  const { alliance, totals, orders, payments } = data;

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
    <main className="container">
      <div className="toolbar">
        <Link href="/admin/alliances" className="btn btn-secondary">← Volver</Link>
        <h1 style={{fontSize:24, fontWeight:700, margin:0}}>Comisiones  {alliance.name}</h1>
      </div>

      <div className="stats">
        <div className="stat"><div className="k">A cobrar (bruto)</div><div className="v">{money(totals.due)}</div></div>
        <div className="stat"><div className="k">Pagado</div><div className="v">{money(totals.paid)}</div></div>
        <div className="stat"><div className="k">Pendiente</div><div className="v">{money(totals.outstanding)}</div></div>
      </div>

      <AlliancePanel allianceId={id} orders={ordersWithCode} payments={payments} />
    </main>
  );
}