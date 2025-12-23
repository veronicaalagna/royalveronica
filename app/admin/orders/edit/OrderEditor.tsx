"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Item = { productId: string; qty: number | string; unitPrice: number };
type PM = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";

function pesos(n: number) { return (Number(n || 0)).toLocaleString("es-AR"); }

export default function OrderEditor({ initial }: { initial: any }) {
  const [clientId, setClientId] = useState<string>(initial.clientId || "");
  const [sellerId, setSellerId] = useState<string>(initial.sellerId || "");
  const [allianceId, setAllianceId] = useState<string>(initial.allianceId || "");
  const [supplierId, setSupplierId] = useState<string>(initial.supplierId || "");
  const [paymentMode, setPaymentMode] = useState<PM>(initial.paymentMode || "CASH");
  const [financingPlanId, setFinancingPlanId] = useState<string>(initial.financingPlanId || "");
  const [discount, setDiscount] = useState<number>(Number(initial.discount || 0));
  const [down, setDown]         = useState<number>(Number(initial.downPayment || 0));
  const [coinpay, setCoinpay]   = useState<number>(Number(initial.coinpayAdvance ?? initial.coinpay ?? 0));

  const [items, setItems] = useState<Item[]>(
    Array.isArray(initial.items)
      ? initial.items.map((it: any) => ({
          productId: String(it.productId || it.product?.id || ""),
          qty: Number(it.qty || 1),
          unitPrice: Number(it.unitPrice || 0),
        }))
      : []
  );

  const [clients, setClients]     = useState<any[]>([]);
  const [sellers, setSellers]     = useState<any[]>([]);
  const [alliances, setAlliances] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts]   = useState<any[]>([]);
  const [plans, setPlans]         = useState<any[]>([]);

  const productsList = useMemo<any[]>(() => {
    if (Array.isArray(products)) return products;
    const maybe = (products as any);
    return (maybe?.items || maybe?.products || maybe?.data || []);
  }, [products]);

  function getProductPricePesos(p: any) {
    if (!p) return 0;
    const candidates = [p.salePrice, p.listPrice, p.price];
    const v = candidates.find((x) => typeof x === "number");
    return Math.round(Number(v || 0));
  }

  useEffect(() => {
    fetch("/api/clients").then(r=>r.json()).then(setClients).catch(()=>{});
    fetch("/api/sellers").then(r=>r.json()).then(setSellers).catch(()=>{});
    fetch("/api/alliances").then(r=>r.json()).then(setAlliances).catch(()=>{});
    fetch("/api/suppliers").then(r=>r.json()).then(setSuppliers).catch(()=>{});
    fetch("/api/products").then(r=>r.json()).then(setProducts).catch(()=>{});
  }, []);

  useEffect(() => {
    const mode = paymentMode || "CASH";
    fetch(`/api/financing-rates?mode=${encodeURIComponent(mode)}`)
      .then(r => r.json())
      .then(setPlans)
      .catch(()=>{});
  }, [paymentMode]);

  function addItem() {
    setItems(arr => [...arr, { productId: "", qty: 1, unitPrice: 0 }]);
  }
  function removeItem(idx: number) {
    setItems(arr => arr.filter((_,i)=>i!==idx));
  }
  function setItem(idx: number, patch: Partial<Item>) {
    setItems(arr => {
      const copy = arr.map((x,i)=> (i===idx ? { ...x, ...patch } : x));
      if (Object.prototype.hasOwnProperty.call(patch, "productId")) {
        const pid = (patch.productId ?? copy[idx].productId) as string;
        const p = productsList.find(pp => pp.id === pid);
        const autoPrice = Math.round(getProductPricePesos(p));
        copy[idx].unitPrice = autoPrice;
        if (!copy[idx].qty) copy[idx].qty = 1;
      }
      return copy;
    });
  }

  const subtotal = useMemo(() => items.reduce((a,it)=> a + (Number(it.qty || 0) * Number(it.unitPrice || 0)), 0), [items]);

  const selPlan:any = useMemo(()=> plans.find((p:any)=> String(p.id) === String(financingPlanId)), [plans, financingPlanId]);
  const selPlanPct = useMemo(()=>{
    const bps = Number(selPlan?.interestBps ?? selPlan?.rateBps ?? null);
    if (!isNaN(bps) && bps>0) return (bps/100);
    const pct = Number(selPlan?.interestPct ?? selPlan?.interest ?? 0);
    return isNaN(pct) ? 0 : pct;
  }, [selPlan]);

  const [saving, setSaving] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Validación: si no es CASH debe haber plan
    if (paymentMode !== "CASH" && !financingPlanId) {
      alert("Elegí un plan de financiación.");
      return;
    }

    setSaving(true);
    try {
      const body = {
        clientId,
        sellerId,
        allianceId: (allianceId || null),
        supplierId: (supplierId || null),
        paymentMode,
        financingPlanId: (paymentMode === "CASH" ? null : (financingPlanId || null)),
        discount: Number(discount || 0),
        downPayment: Number(down || 0),
        coinpayAdvance: Number(coinpay || 0),
        items: items.map(it => ({
          productId: it.productId,
          qty: Number(it.qty || 0),
          unitPrice: Number(it.unitPrice || 0),
        })),
      };

      const res = await fetch(`/api/orders/${initial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const txt = await res.text();
        alert("Error al guardar: " + txt);
      } else {
        window.location.href = `/admin/orders/${initial.id}`;
      }
    } catch {
      alert("Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto" }}>
      <div style={{ marginBottom: 8 }}>
        <Link href={`/admin/orders/${initial.id}`} className="btn btn-secondary">← Volver</Link>
      </div>

      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 10 }}>Editar orden #{initial.code}</h1>

      <form onSubmit={onSubmit} className="card" style={{ display:"grid", gap:12, padding:12 }}>
        {/* Fila 1 */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,minmax(180px,1fr))", gap:8 }}>
          <label>Cliente
            <select value={clientId} onChange={e=>setClientId(e.target.value)} required>
              <option value="">-- elegir --</option>
              {clients.map(c=> <option key={c.id} value={c.id}>{c.name || c.fullName || c.razonSocial || c.legalName || c.id}</option>)}
            </select>
          </label>
          <label>Vendedor
            <select value={sellerId} onChange={e=>setSellerId(e.target.value)}>
              <option value="">(sin vendedor)</option>
              {sellers.map(s=> <option key={s.id} value={s.id}>{s.name || s.fullName || s.id}</option>)}
            </select>
          </label>
          <label>Alianza
            <select value={allianceId} onChange={e=>setAllianceId(e.target.value)}>
              <option value="">(sin alianza)</option>
              {alliances.map(a=> <option key={a.id} value={a.id}>{a.name || a.title || a.id}</option>)}
            </select>
          </label>
        </div>

        {/* Fila 2 */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,minmax(140px,1fr))", gap:8 }}>
          <label>Proveedor
            <select value={supplierId} onChange={e=>setSupplierId(e.target.value)}>
              <option value="">(sin proveedor)</option>
              {suppliers.map(su=> <option key={su.id} value={su.id}>{su.name || su.legalName || su.id}</option>)}
            </select>
          </label>
          <label>Descuento
            <input type="number" step="1" value={discount} onChange={e=>setDiscount(Number(e.target.value || 0))}/>
          </label>
          <label>Anticipo
            <input type="number" step="1" value={down} onChange={e=>setDown(Number(e.target.value || 0))}/>
          </label>
          <label>Coinpay
            <input type="number" step="1" value={coinpay} onChange={e=>setCoinpay(Number(e.target.value || 0))}/>
          </label>
        </div>

        {/* Fila 3 */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(2,minmax(220px,1fr))", gap:8 }}>
          <label>Modo
            <select value={paymentMode} onChange={e=>{ const m = e.target.value as PM; setPaymentMode(m); setFinancingPlanId(""); }}>
              <option value="CASH">Efectivo</option>
              <option value="OWN_FIN">Financiación propia</option>
              <option value="CARD">Tarjeta</option>
              <option value="BANK_FIN">Financiación empresa</option>
            </select>
          </label>
          <label>Plan {paymentMode!=="CASH" && selPlan ? <small style={{opacity:.75}}>({selPlanPct.toFixed(2)}% interés)</small> : null}
            <select value={financingPlanId} onChange={e=>setFinancingPlanId(e.target.value)} disabled={paymentMode==="CASH"}>
              <option value="">{paymentMode==="CASH" ? "(no aplica)" : "-- elegir --"}</option>
              {plans.map((p:any)=> {
                const bps = Number(p.interestBps ?? p.rateBps ?? null);
                const pct = !isNaN(bps) && bps>0 ? (bps/100) : Number(p.interestPct ?? p.interest ?? 0);
                const label = p.name ? `${p.name} • ${pct?.toFixed(2) ?? "0.00"}%` : `${p.mode||""} ${p.installments||""} cuotas • ${pct?.toFixed(2) ?? "0.00"}%`;
                return <option key={p.id} value={p.id}>{label}</option>;
              })}
            </select>
          </label>
        </div>

        {/* Items */}
        <div className="card" style={{ padding:8, overflowX:"auto" }}>
          <table className="table" style={{ minWidth: 600 }}>
            <thead>
              <tr>
                <th style={{minWidth:220}}>Item</th>
                <th style={{width:90}}>Cant</th>
                <th style={{width:120}}>Precio</th>
                <th style={{textAlign:"right", width:120}}>Subtotal</th>
                <th style={{width:80}}></th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, idx) => {
                const q  = Number(it.qty || 0);
                const up = Number(it.unitPrice || 0);
                return (
                  <tr key={idx}>
                    <td>
                      <select value={it.productId} onChange={e=>setItem(idx, { productId: e.target.value })} style={{ minWidth: 220 }}>
                        <option value="">-- elegir --</option>
                        {productsList.map((pp:any)=><option key={pp.id} value={pp.id}>{pp.name}</option>)}
                      </select>
                    </td>
                    <td><input type="number" min={1} step={1} value={it.qty} onChange={e=>setItem(idx, { qty: Number(e.target.value || 0) })} style={{ width: 90 }}/></td>
                    <td><input type="number" step="1" value={it.unitPrice} onChange={e=>setItem(idx, { unitPrice: Number(e.target.value || 0) })} style={{ width: 120 }}/></td>
                    <td style={{ textAlign:"right" }}>${pesos(q * up)}</td>
                    <td><button type="button" className="btn btn-danger" onClick={()=>removeItem(idx)}>Quitar</button></td>
                  </tr>
                );
              })}
              <tr>
                <td colSpan={5}><button type="button" className="btn btn-secondary" onClick={addItem}>+ Agregar item</button></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Totales */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={{ opacity:.85 }}>
            Subtotal: ${pesos(subtotal)}
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <Link href={`/admin/orders/${initial.id}`} className="btn btn-secondary">Cancelar</Link>
            <button className="btn btn-primary" disabled={saving}>{saving ? "Guardando..." : "Guardar cambios"}</button>
          </div>
        </div>
      </form>
    </main>
  );
}