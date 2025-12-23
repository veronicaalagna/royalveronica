"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

type PM = "CASH"|"OWN_FIN"|"CARD"|"BANK_FIN";

type OrderHeader =    clientId: string|null;
  sellerId: string|null;
  allianceId: string|null;
  supplierId: string|null;
  paymentMode: PM;
  financingPlanId: string|null;
  discount: number;
  downPayment: number;
  coinpayAdvance: number;
};

type Opt = { id: string; name: string };
type Plan = { id: string; name?: string; installments: number; interestPct: number };

export default function HeaderEditor({ orderId }: { orderId: string })    const router = useRouter();
  const search = useSearchParams();
  const isEdit = search.get("edit") === "1";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);

  const [clients, setClients]     = useState<Opt[]>([]);
  const [sellers, setSellers]     = useState<Opt[]>([]);
  const [alliances, setAlliances] = useState<Opt[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [plans, setPlans]         = useState<Plan[]>([]);

  const [data, setData] = useState<OrderHeader>(     clientId: null, sellerId: null, allianceId: null, supplierId: null,
    paymentMode: "CASH", financingPlanId: null,
    discount: 0, downPayment: 0, coinpayAdvance: 0
  });

  // cargar listas base (solo en modo edición)
  useEffect(() =>      if (!isEdit) return;
    (async () =>        setLoading(true);
      const [cl, se, al, su, ord] = await Promise.all([
        fetch("/api/clients",   { cache:"no-store" }).then(r=>r.json()).catch(()=>[]),
        fetch("/api/sellers",   { cache:"no-store" }).then(r=>r.json()).catch(()=>[]),
        fetch("/api/alliances", { cache:"no-store" }).then(r=>r.json()).catch(()=>[]),
        fetch("/api/suppliers", { cache:"no-store" }).then(r=>r.json()).catch(()=>[]),
        fetch(`/api/orders/${orderId}`, { cache:"no-store" }).then(r=>r.json()).catch(()=>null),
      ]);

      const mapPeople = (arr:any[]) => (Array.isArray(arr) ? arr.map(x=>({ id:String(x.id), name:String(x.name||x.title||x.code||x.id) })) : []);
      setClients(mapPeople(cl));
      setSellers(mapPeople(se));
      setAlliances(mapPeople(al));
      setSuppliers(mapPeople(su));

      const pm: PM = (ord?.paymentMode || "CASH");
      setData(         clientId: ord?.clientId ?? ord?.client?.id ?? null,
        sellerId: ord?.sellerId ?? ord?.seller?.id ?? null,
        allianceId: ord?.allianceId ?? ord?.alliance?.id ?? null,
        supplierId: ord?.supplierId ?? ord?.supplier?.id ?? null,
        paymentMode: pm,
        financingPlanId: ord?.financingPlanId ?? ord?.financingPlan?.id ?? null,
        discount: Number(ord?.discount||0),
        downPayment: Number(ord?.downPayment||0),
        coinpayAdvance: Number(ord?.coinpayAdvance ?? ord?.coinpay ?? 0),
      });

      // cargar planes segun modo actual
      if (pm !== "CASH")          const pls = await fetch(`/api/financing-rates?mode=${pm}`, { cache:"no-store" }).then(r=>r.json()).catch(()=>[]);
        setPlans(Array.isArray(pls) ? pls.map((p:any)=>(           id:String(p.id), name: String(p.name || `${pm} ${p.installments} cuotas`),
          installments: Number(p.installments||0),
          interestPct: Number(p.interestPct||0)
        })) : []);
      } else          setPlans([]);
      }

      setLoading(false);
    })();
  }, [isEdit, orderId]);

  // cuando cambia el modo, recargo planes
  async function onModeChange(next: PM)      setData(d => ({ ...d, paymentMode: next, financingPlanId: null }));
    if (next === "CASH") { setPlans([]); return; }
    const pls = await fetch(`/api/financing-rates?mode=${next}`, { cache:"no-store" }).then(r=>r.json()).catch(()=>[]);
    setPlans(Array.isArray(pls) ? pls.map((p:any)=>(       id:String(p.id), name:String(p.name || `${next} ${p.installments} cuotas`),
      installments:Number(p.installments||0), interestPct:Number(p.interestPct||0)
    })) : []);
  }

  const selectedPlan = useMemo(() => plans.find(p => p.id === data.financingPlanId || ""), [plans, data.financingPlanId]);

  if (!isEdit) return null;
  if (loading)  return <div className="card" style={{padding:12}}>Cargando editor…</div>;

  async function onSave(e: React.FormEvent)      e.preventDefault();
    setSaving(true);
    const payload:any =        clientId: data.clientId, sellerId: data.sellerId, allianceId: data.allianceId, supplierId: data.supplierId,
      paymentMode: data.paymentMode,
      financingPlanId: data.paymentMode === "CASH" ? null : (data.financingPlanId || null),
      discount: Number(data.discount||0),
      downPayment: Number(data.downPayment||0),
      coinpayAdvance: Number(data.coinpayAdvance||0),
    };
    const res = await fetch(`/api/orders/${orderId}`, { method:"PUT", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(payload) });
    setSaving(false);
    if (res.ok)        router.push(`/admin/orders/${orderId}`);
      router.refresh();
    } else        const j = await res.json().catch(()=> (  as any));
      alert(j?.error || "No se pudo guardar");
    }
  }

  return (
  <div className="card" style={{ padding: 12, marginTop: 12 }}>
      <h3 style={{ marginTop: 0 }}>Editar cabecera</h3>

      {/* fila 1: cliente, vendedor, alianza */}
      <form onSubmit={onSave} style={{ display:"grid", gap:8 }}>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(180px,1fr))", gap:8 }}>
          <label>Cliente
            <select value={data.clientId || ""} onChange={e=>setData({...data, clientId: e.target.value || null})} required>
              <option value="">-- elegir --</option>
              {clients.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <label>Vendedor
            <select value={data.sellerId || ""} onChange={e=>setData({...data, sellerId: e.target.value || null})}>
              <option value="">(sin vendedor)</option>
              {sellers.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <label>Alianza
            <select value={data.allianceId || ""} onChange={e=>setData({...data, allianceId: e.target.value || null})}>
              <option value="">(sin alianza)</option>
              {alliances.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        </div>

        {/* fila 2: descuento, anticipo, coinpay */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(160px,1fr))", gap:8 }}>
          <label>Descuento
            <input type="number" value={data.discount} onChange={e=>setData({...data, discount: Number(e.target.value||0)})}/>
          </label>
          <label>Anticipo
            <input type="number" value={data.downPayment} onChange={e=>setData({...data, downPayment: Number(e.target.value||0)})}/>
          </label>
          <label>Coinpay
            <input type="number" value={data.coinpayAdvance} onChange={e=>setData({...data, coinpayAdvance: Number(e.target.value||0)})}/>
          </label>
        </div>

        {/* fila 3: modo, plan, proveedor */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(180px,1fr))", gap:8 }}>
          <label>Modo
            <select value={data.paymentMode} onChange={e=>onModeChange(e.target.value as PM)}>
              <option value="CASH">Efectivo</option>
              <option value="OWN_FIN">Financiacion Propia</option>
              <option value="CARD">Tarjeta</option>
              <option value="BANK_FIN">Financiacion Empresa</option>
            </select>
          </label>

          {data.paymentMode !== "CASH" ? (
            <label>Plan
              <select value={data.financingPlanId || ""} onChange={e=>setData({...data, financingPlanId: e.target.value || null})}>
                <option value="">-- elegir --</option>
                {plans.map(p=><option key={p.id} value={p.id}>{p.installments} cuotas</option>)}
              </select>
              {selectedPlan && (
                <div style={{ fontSize:12, opacity:0.8, marginTop:4 }}>
                  rate: {selectedPlan.interestPct}% — {selectedPlan.installments} cuotas
                </div>
              )}
            </label>
          ) : <div />}

          <label>Proveedor
            <select value={data.supplierId || ""} onChange={e=>setData({...data, supplierId: e.target.value || null})}>
              <option value="">(sin proveedor)</option>
              {suppliers.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        </div>

        <div style={{ display:"flex", gap:8, marginTop:6 }}>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</button>
          <button type="button" className="btn btn-secondary" onClick={()=>{ location.href = `/admin/orders/${orderId}`; }}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}