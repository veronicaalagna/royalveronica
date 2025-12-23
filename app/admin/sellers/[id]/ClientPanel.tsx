"use client";
function displayOrderCode(o:any){
  return o?.orderCode ?? o?.order?.code ?? o?.code ?? o?.orderId ?? o?.id ?? "-";
}


import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

function money(n:number){
  return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(n||0);
}

type OrderBrief = { orderId: string; clientName?: string; outstanding?: number };

export default function ClientPanel({
  sellerId,
  orders,
  payments
}: { sellerId: string; orders: OrderBrief[]; payments: any[] }) {

  const router = useRouter();

  const [orderId, setOrderId] = useState<string>(orders?.[0]?.orderId ?? "");
  const current = useMemo(()=> orders?.find(o => o.orderId === orderId), [orders, orderId]);

  const [amount, setAmount] = useState<string>(current ? String(current.outstanding ?? 0) : "");
  const [busy, setBusy] = useState(false);

  function onOrderChange(v:string){
    setOrderId(v);
    const found = orders?.find(o=>o.orderId===v);
    setAmount(found ? String(found.outstanding ?? 0) : "");
  }

  async function onSubmit(e: React.FormEvent){
    e.preventDefault();
    if(!orderId){ alert("Elegí una orden"); return; }
    const num = Math.round(Number(amount || 0));
    if(!Number.isFinite(num) || num <= 0){ alert("Monto inválido"); return; }

    try{
      setBusy(true);
      const res = await fetch(`/api/sellers/${sellerId}/commission-payments`, {
        method: "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify({ orderId, amount: num })
      });
      if(!res.ok){
        const txt = await res.text();
        throw new Error(txt || `HTTP ${res.status}`);
      }
      setAmount("");
      router.refresh();
    }catch(err:any){
      console.error("Guardar pago comisión:", err);
      alert("No se pudo guardar el pago de comisión:\n" + (err?.message || err));
    }finally{
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ padding:12, display:"grid", gap:8 }}>
      <h3 style={{ margin:0, fontSize:16 }}>Pago de comisión</h3>

      <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
        <label>Orden
          <select value={orderId} onChange={e=>onOrderChange(e.target.value)} style={{ marginLeft:6, minWidth:200 }}>
            {orders?.map(o => <option key={o.orderCode ?? o.order?.code ?? o.orderId} value={o.orderCode ?? o.order?.code ?? o.orderId}>{o.orderCode ?? o.order?.code ?? o.orderId}</option>)}
          </select>
        </label>

        {current && (
          <>
            <span style={{ opacity:0.8 }}>Cliente: {current.clientName || "-"}</span>
            <span style={{ fontWeight:700 }}>Saldo: {money(current.outstanding ?? 0)}</span>
            <Link href={`/admin/orders/${current.orderCode ?? current.order?.code ?? current.orderId}`} className="btn btn-secondary">Ver {current.orderCode ?? current.order?.code ?? current.orderId}</Link>
          </>
        )}
      </div>

      <form onSubmit={onSubmit} style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
        <label>Monto
          <input
            type="number"
            min={1}
            step={1}
            value={amount}
            onChange={e=>setAmount(e.target.value)}
            style={{ marginLeft:6, width:140 }}
          />
        </label>

        <button className="btn btn-primary" disabled={busy || !orderId || !amount}>
          {busy ? "Guardando..." : "Guardar pago"}
        </button>
      </form>
    </div>
  );
}
