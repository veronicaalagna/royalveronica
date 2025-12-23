"use client";
import { useEffect, useMemo, useState } from "react";

type Payment = { id: string; amount: number };
type Mode = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";

function money(n:number){ 
  return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(Math.round(n||0)); 
}

function modeLabel(m:Mode){
  switch(m){
    case "CASH": return "Contado";
    case "OWN_FIN": return "Financiado (Empresa)";
    case "CARD": return "Financiado (Tarjeta)";
    case "BANK_FIN": return "Financiado (Banco)";
    default: return String(m||"");
  }
}

export default function ClientPaymentsPanel({
  orderId,
  orderCode,
  paymentMode,
  financingPlanId,
  baseSubtotal,   // suma items = qty*unitPrice
  discount,       // sin centavos
  downPayment,    // sin centavos
  coinpay,        // sin centavos
  initialPayments // pagos ya existentes (si vienen)
}:{
  orderId: string;
  orderCode: string;
  paymentMode: Mode;
  financingPlanId?: string|null;
  baseSubtotal: number;
  discount: number;
  downPayment: number;
  coinpay: number;
  initialPayments?: Payment[];
}){
  const [payments, setPayments] = useState<Payment[]>(Array.isArray(initialPayments)? initialPayments : []);
  const [loading, setLoading] = useState(false);
  const [schedule, setSchedule] = useState<any>(null);
  const [toCollect, setToCollect] = useState<number>(0); // total a cobrar (con o sin intereses)

  // Contado: subtotal - descuento - anticipo - coinpay
  const cashCollect = useMemo(()=> Math.max(0, Math.round((baseSubtotal||0) - (discount||0) - (downPayment||0) - (coinpay||0))), [baseSubtotal,discount,downPayment,coinpay]);

  useEffect(()=>{
    let cancelled = false;

    async function run(){
      if (paymentMode === "CASH") {
        setSchedule(null);
        setToCollect(cashCollect);
        return;
      }
      try{
        setLoading(true);
        const qp = new URLSearchParams({
          orderId,
          mode: paymentMode,
          graceDays: "30",
        });
        if (paymentMode !== "CASH" && financingPlanId) qp.set("planId", financingPlanId);
        const res = await fetch(/api/financing/calc?);
        const j = await res.json();
        if (!cancelled) {
          setSchedule(j || null);
          const principal = Number(j?.principal || cashCollect);
          const interests = Number(j?.interestTotal || 0);
          setToCollect(Math.round(principal + interests));
        }
      }catch(_e){
        if (!cancelled){
          setSchedule(null);
          setToCollect(cashCollect);
        }
      }finally{
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return ()=>{ cancelled = true; }
  }, [orderId, paymentMode, financingPlanId, cashCollect]);

  const totalPaid = useMemo(()=> payments.reduce((a,p)=>a + Number(p.amount||0), 0), [payments]);
  const balance = Math.max(0, Math.round((toCollect||0) - (totalPaid||0)));

  // Alta de pago
  async function addPayment(ev:React.FormEvent<HTMLFormElement>){
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const amount = Number(fd.get("amount") || 0);

    if (!amount || amount <= 0) { alert("Monto inválido"); return; }

    const res = await fetch("/api/order-payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, amount }) // sólo lo requerido (sin centavos)
    });
    if (res.ok){
      const created = await res.json();
      setPayments(prev => [{ id: created.id, amount: created.amount }, ...prev]);
      ev.currentTarget.reset();
    }else{
      const j = await res.json().catch(()=> ({} as any));
      alert(j?.error || "Error creando pago");
    }
  }

  // Eliminar pago
  async function deletePayment(id:string){
    if (!confirm("¿Eliminar pago?")) return;
    const res = await fetch(/api/order-payments/, { method: "DELETE" });
    if (res.ok){
      setPayments(prev => prev.filter(p => p.id !== id));
    }else{
      const j = await res.json().catch(()=> ({} as any));
      alert(j?.error || "Error eliminando pago");
    }
  }

  return (
    <div style={{ border:"1px solid #ddd", borderRadius:8, padding:12, marginTop:12 }}>
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center", marginBottom:8 }}>
        <strong>Orden {orderCode}</strong>
        <span>Modalidad: {modeLabel(paymentMode)}</span>
        {loading ? <span style={{ opacity:.7 }}>Calculando financiación…</span> : null}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, marginBottom:10, alignItems:"center" }}>
        <div><span style={{ opacity:.8 }}>A cobrar</span><div style={{ fontWeight:700 }}>{money(toCollect)}</div></div>
        <div><span style={{ opacity:.8 }}>Cobrado</span><div style={{ fontWeight:700 }}>{money(totalPaid)}</div></div>
        <div><span style={{ opacity:.8 }}>Saldo</span><div style={{ fontWeight:700, color: balance>0 ? "#c00" : "#0a0" }}>{money(balance)}</div></div>
        <form onSubmit={addPayment} style={{ display:"flex", gap:6, justifyContent:"flex-end" }}>
          <input name="amount" type="number" min="1" step="1" placeholder="Monto (ARS)" style={{ width:130, padding:"6px 8px" }} />
          <button className="btn btn-primary" type="submit">Agregar pago</button>
        </form>
      </div>

      {schedule?.installments?.length ? (
        <div style={{ marginBottom:10 }}>
          <div style={{ fontWeight:700, marginBottom:4 }}>Plan de cuotas (gracia 30 días)</div>
          <table className="table">
            <thead><tr><th>#</th><th>Vencimiento</th><th style={{ textAlign:"right" }}>Importe</th></tr></thead>
            <tbody>
              {schedule.installments.map((cu:any, i:number)=>(
                <tr key={i}>
                  <td>{i+1}</td>
                  <td>{cu.dueDate ? new Date(cu.dueDate).toLocaleDateString("es-AR") : "-"}</td>
                  <td style={{ textAlign:"right" }}>{money(cu.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div>
        <div style={{ fontWeight:700, margin:"6px 0" }}>Pagos</div>
        {payments.length === 0 ? <div style={{ opacity:.7 }}>Sin pagos registrados.</div> : (
          <table className="table">
            <thead><tr><th>Monto</th><th style={{ width:120 }}></th></tr></thead>
            <tbody>
              {payments.map(p=>(
                <tr key={p.id}>
                  <td>{money(p.amount)}</td>
                  <td style={{ textAlign:"right" }}>
                    <button className="btn btn-danger" onClick={()=>deletePayment(p.id)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}