"use client";
import { useEffect, useMemo, useState } from "react";

type PayMode = "CASH"|"OWN_FIN"|"CARD"|"BANK_FIN"|null;

type Payment = {
  id: string;
  amount: number;
  note: string | null;
  createdAt: string | Date;
};

type Props = {
  orderId: string;
  paymentMode: PayMode;
  financingPlanId: string | null;
  base: number;
  paid: number;
  outstanding: number;
  payments?: Payment[]; // opcional si viene del server
};

const money = (n:number)=> new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(n||0);

export default function PaymentPanel({ orderId, paymentMode, financingPlanId, base, paid, outstanding, payments }: Props){
  const [loading, setLoading] = useState(false);
  const [schedule, setSchedule] = useState<any|null>(null);

  const [list, setList] = useState<Payment[]>(payments ?? []);
  const [amount, setAmount] = useState<string>("");
  const [note, setNote] = useState<string>("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState<string>("");
  const [editNote, setEditNote] = useState<string>("");

  const [hidePaid, setHidePaid] = useState<boolean>(true);

  const showSchedule = !!paymentMode && paymentMode !== "CASH";

  // Si no nos pasan los pagos desde el server, intento cargarlos de /api/orders/:id
  useEffect(()=>{
    if (typeof payments !== "undefined") return;
    fetch(`/api/orders/${orderId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => setList(data?.payments || []))
      .catch(()=>{});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  // Cronograma de financiación (para OWN_FIN / CARD / BANK_FIN)
  useEffect(()=>{
    if(!showSchedule) return;
    let url = `/api/financing/calc?orderId=${orderId}&mode=${paymentMode}&graceDays=30`;
    if (paymentMode !== "CASH" && financingPlanId) url += `&planId=${financingPlanId}`;
    setLoading(true);
    fetch(url).then(r=>r.json()).then(setSchedule).catch(()=>{}).finally(()=>setLoading(false));
  }, [orderId, paymentMode, financingPlanId, showSchedule]);

  // Distribuye los pagos en orden sobre las cuotas para determinar estado (Pagada/Parcial/Pendiente)
  const cuotas = useMemo(()=>{
    const raw: Array<{amount:number; dueDate:string|Date}> = schedule?.installments || [];
    if (!raw.length) return [];

    // montos de cuotas
    const remaining = raw.map(c => Number(c.amount||0));
    // pagos totales: los que ya tenía la orden + los que se ven en lista
    let pool = (paid||0) + list.reduce((a,p)=>a + (Number(p.amount)||0), 0);

    const out = raw.map((c, i) => {
      const orig = Number(c.amount||0);
      let payApplied = 0;
      if (pool > 0) {
        const take = Math.min(pool, remaining[i]);
        payApplied = take;
        remaining[i] -= take;
        pool -= take;
      }
      const rest = Math.max(0, orig - payApplied);
      const status = rest === 0 ? "Pagada" : (payApplied > 0 ? "Parcial" : "Pendiente");
      return {
        index: i+1,
        dueDate: c.dueDate,
        amount: orig,
        paidApplied: payApplied,
        remaining: rest,
        status
      };
    });
    return out;
  }, [schedule, list, paid]);

  const outstandingLive = useMemo(()=>{
    const paidLocal = list.reduce((a,p)=>a + (Number(p.amount)||0), paid||0);
    return Math.max(0, Number(base||0) - paidLocal);
  }, [base, paid, list]);

  async function addPayment(e:React.FormEvent){
    e.preventDefault();
    const val = Math.max(0, Number(amount||0));
    if(!val) return;
    const res = await fetch("/api/order-payments", {
      method:"POST",
      headers:{ "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, amount: val, note }),
    });
    if (res.ok) {
      const data = await res.json();
      const created: Payment = data?.payment ?? data;
      if (created?.id) {
        setList(prev=>[...(prev||[]), created]);
        setAmount("");
        setNote("");
      } else {
        location.reload();
      }
    } else {
      alert("No se pudo registrar el pago");
    }
  }

  function startEdit(p: Payment){
    setEditingId(p.id);
    setEditAmount(String(p.amount ?? 0));
    setEditNote(p.note ?? "");
  }
  function cancelEdit(){
    setEditingId(null);
    setEditAmount("");
    setEditNote("");
  }
  async function saveEdit(e:React.FormEvent){
    e.preventDefault();
    if(!editingId) return;
    const val = Math.max(0, Number(editAmount||0));
    const res = await fetch(`/api/order-payments/${editingId}`, {
      method:"PATCH",
      headers:{ "Content-Type": "application/json" },
      body: JSON.stringify({ amount: val, note: editNote }),
    });
    if (res.ok) {
      setList(prev => prev.map(p => p.id===editingId ? { ...p, amount: val, note: editNote } : p));
      cancelEdit();
    } else {
      alert("No se pudo guardar");
    }
  }
  async function delPayment(id:string){
    if(!confirm("¿Eliminar este pago?")) return;
    const res = await fetch(`/api/order-payments/${id}`, { method: "DELETE" });
    if (res.ok) {
      setList(prev => prev.filter(p => p.id !== id));
      if (editingId === id) cancelEdit();
    } else {
      alert("No se pudo eliminar");
    }
  }

  return (
    <div className="card" style={{ padding: 10, display:"grid", gap: 12 }}>
      {paymentMode==="CASH" && (
        <div style={{opacity:.9}}>
          Efectivo (cobro inmediato). {outstandingLive<=0 ? "Sin deuda." : `Pendiente: ${money(outstandingLive)}`}
        </div>
      )}

      {(paymentMode==="CARD" || paymentMode==="BANK_FIN" || paymentMode==="OWN_FIN") && (
        <>
          {loading && <div>Cargando cronograma...</div>}

          {cuotas.length>0 && (
            <>
              <div style={{display:"flex", gap:16, flexWrap:"wrap", alignItems:"center"}}>
                <label style={{display:"inline-flex", alignItems:"center", gap:6}}>
                  <input type="checkbox" checked={hidePaid} onChange={e=>setHidePaid(e.target.checked)} />
                  Ocultar cuotas pagadas
                </label>
                <div>Base: <strong>{money(base)}</strong></div>
                <div>Pagado: <strong>{money((paid||0) + list.reduce((a,p)=>a+(p.amount||0),0))}</strong></div>
                <div>Pendiente: <strong>{money(outstandingLive)}</strong></div>
              </div>

              <div className="table-wrap">
                <table className="table rt">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Vencimiento</th>
                      <th>Cuota</th>
                      <th>Estado</th>
                      <th>Resta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cuotas
                      .filter(c => hidePaid ? c.status!=="Pagada" : true)
                      .map((cu) => (
                        <tr key={cu.index}>
                          <td>{cu.index}</td>
                          <td>{new Date(cu.dueDate).toLocaleDateString("es-AR")}</td>
                          <td>{money(cu.amount)}</td>
                          <td>{cu.status}</td>
                          <td>{cu.status==="Pagada" ? "-" : money(cu.remaining)}</td>
                        </tr>
                      ))
                    }
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* Lista de pagos */}
      <div className="table-wrap">
        <table className="table rt">
          <thead><tr><th>Fecha</th><th>Importe</th><th>Nota</th><th style={{textAlign:"right"}}>Acciones</th></tr></thead>
          <tbody>
            {list?.length ? list.map(p => {
              const isEditing = editingId === p.id;
              return (
                <tr key={p.id}>
                  <td>{new Date(p.createdAt).toLocaleString("es-AR")}</td>
                  <td>
                    {isEditing ? (
                      <input type="number" min={0} step={1} value={editAmount} onChange={e=>setEditAmount(e.target.value)} className="input" style={{width:120}} />
                    ) : (
                      money(p.amount)
                    )}
                  </td>
                  <td>
                    {isEditing ? (
                      <input value={editNote} onChange={e=>setEditNote(e.target.value)} className="input" />
                    ) : (
                      p.note || "-"
                    )}
                  </td>
                  <td style={{textAlign:"right"}}>
                    {isEditing ? (
                      <span style={{display:"inline-flex", gap:8, flexWrap:"wrap"}}>
                        <button className="btn btn-primary" onClick={saveEdit}>Guardar</button>
                        <button className="btn btn-secondary" onClick={cancelEdit}>Cancelar</button>
                      </span>
                    ) : (
                      <span style={{display:"inline-flex", gap:8, flexWrap:"wrap"}}>
                        <button className="btn btn-secondary" onClick={()=>startEdit(p)}>Editar</button>
                        <button className="btn btn-danger" onClick={()=>delPayment(p.id)}>Eliminar</button>
                      </span>
                    )}
                  </td>
                </tr>
              );
            }) : (
              <tr><td colSpan={4} style={{opacity:.8}}>Sin pagos registrados.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Alta de pago */}
      <form onSubmit={addPayment} style={{display:"flex", gap:8, flexWrap:"wrap", alignItems:"center"}}>
        <input
          type="number" min={0} step={1}
          value={amount} onChange={e=>setAmount(e.target.value)}
          placeholder="Importe a cobrar" className="input" style={{width:180}}
        />
        <input
          value={note} onChange={e=>setNote(e.target.value)}
          placeholder="Nota (opcional)" className="input" style={{minWidth:220}}
        />
        <button className="btn btn-primary" disabled={!Number(amount||0)}>Registrar pago</button>
      </form>
    </div>
  );
}