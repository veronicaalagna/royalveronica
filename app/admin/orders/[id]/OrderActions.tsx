"use client";
import { useEffect, useMemo, useState } from "react";
type PM = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";

type Props =    orderId: string;
  initPaymentMode: PM;
  initFinancingPlanId?: string|null;
  initDiscount: number;
  initDown: number;
  initCoinpay: number;
};

export default function OrderActions(   orderId, initPaymentMode, initFinancingPlanId, initDiscount, initDown, initCoinpay
}: Props)    const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paymentMode, setPaymentMode] = useState<PM>(initPaymentMode);
  const [financingPlanId, setFinancingPlanId] = useState<string>(initFinancingPlanId || "");
  const [discount, setDiscount] = useState<string>(String(initDiscount || 0));
  const [downPayment, setDownPayment] = useState<string>(String(initDown || 0));
  const [coinpayAdvance, setCoinpayAdvance] = useState<string>(String(initCoinpay || 0));
  const [plans, setPlans] = useState<any[]>([]);

  async function loadPlans(mode: PM)      const r = await fetch(`/api/financing-rates?mode=${mode}`, { cache: "no-store" });
    const j = await r.json().catch(()=>[]);
    setPlans(Array.isArray(j) ? j : []);
  }

  useEffect(()=>{ if (paymentMode!=="CASH") loadPlans(paymentMode); }, [paymentMode]);

  async function onSave()      setSaving(true);
    const body:any =        paymentMode,
      discount: Number(discount||0),
      downPayment: Number(downPayment||0),
      coinpayAdvance: Number(coinpayAdvance||0),
      financingPlanId: paymentMode==="CASH" ? null : (financingPlanId || null),
    };
    const res = await fetch(`/api/orders/${orderId}`,        method: "PUT",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (!res.ok)        const j = await res.json().catch(()=>( ));
      alert(j?.error || "No se pudo guardar");
      return;
    }
    location.reload();
  }

  async function onDelete()      if (!confirm("¿Eliminar la orden? Esta acción no se puede deshacer.")) return;
    const r = await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
    if (r.ok) { location.href = "/admin/orders"; }
    else        const j = await r.json().catch(()=>( ));
      alert(j?.error || "No se pudo eliminar");
    }
  }

  return (
  <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
      {!editing ? (
        <>
          <button className="btn btn-primary" onClick={()=>setEditing(true)}>Editar</button>
          <button className="btn btn-danger" onClick={onDelete}>Eliminar</button>
        </>
      ) : (
        <div className="card" style={{ display:"flex", gap:8, alignItems:"center", padding:8, flexWrap:"wrap" }}>
          <label>Modo
            <select value={paymentMode} onChange={e=>setPaymentMode(e.target.value as PM)}>
              <option value="CASH">Efectivo</option>
              <option value="OWN_FIN">Financiacion Propia</option>
              <option value="CARD">Tarjeta</option>
              <option value="BANK_FIN">Financiacion Empresa</option>
            </select>
          </label>
          {paymentMode!=="CASH" && (
            <label>Plan
              <select value={financingPlanId} onChange={e=>setFinancingPlanId(e.target.value)}>
                <option value="">-- elegir --</option>
                {plans.map(p => (
                  <option key={p.id} value={p.id}>
                    {`${p.installments} cuotas — ${Number(p.interestPct||0).toFixed(2)}%`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>Descuento <input type="number" value={discount} onChange={e=>setDiscount(e.target.value)} style={{ width:120 }}/></label>
          <label>Anticipo <input type="number" value={downPayment} onChange={e=>setDownPayment(e.target.value)} style={{ width:120 }}/></label>
          <label>Coinpay <input type="number" value={coinpayAdvance} onChange={e=>setCoinpayAdvance(e.target.value)} style={{ width:120 }}/></label>
          <button className="btn btn-secondary" onClick={()=>setEditing(false)}>Cancelar</button>
          <button className="btn btn-success" onClick={onSave} disabled={saving}>{saving?"Guardando...":"Guardar"}</button>
        </div>
      )}
    </div>
  );
}