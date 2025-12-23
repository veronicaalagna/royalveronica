"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

export default function OrderEditor({ initial }: { initial: any })    const r = useRouter();
  const sp = useSearchParams();
  const [saving, setSaving] = useState(false);

  // cabecera
  const [clientId, setClientId] = useState<string>(initial.clientId||"");
  const [sellerId, setSellerId] = useState<string>(initial.sellerId||"");
  const [allianceId, setAllianceId] = useState<string>(initial.allianceId||"");
  const [supplierId, setSupplierId] = useState<string>(initial.supplierId||"");
  const [paymentMode, setPaymentMode] = useState<"CASH"|"OWN_FIN"|"CARD"|"BANK_FIN">(initial.paymentMode||"CASH");
  const [financingPlanId, setFinancingPlanId] = useState<string>(initial.financingPlanId||"");
  const [discount, setDiscount] = useState<number>(Number(initial.discount||0));
  const [downPayment, setDownPayment] = useState<number>(Number(initial.downPayment||0));
  const [coinpay, setCoinpay] = useState<number>(Number(initial.coinpayAdvance||0));

  // items
  type Item = { productId: string; qty: number; unitPrice: number; name?: string; };
  const [items, setItems] = useState<Item[]>(
    (initial.items||[]).map((it:any)=>({ productId: it.productId, qty: Number(it.qty||1), unitPrice: Number(it.unitPrice||0), name: it.product?.name }))
  );

  // catálogos
  const [clients, setClients] = useState<any[]>([]);
  const [sellers, setSellers] = useState<any[]>([]);
  const [alliances, setAlliances] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);

  useEffect(()=>{ fetch("/api/clients").then(r=>r.json()).then(setClients) },[]);
  useEffect(()=>{ fetch("/api/sellers").then(r=>r.json()).then(setSellers) },[]);
  useEffect(()=>{ fetch("/api/alliances").then(r=>r.json()).then(setAlliances) },[]);
  useEffect(()=>{ fetch("/api/suppliers").then(r=>r.json()).then(setSuppliers) },[]);
  useEffect(()=>{ fetch("/api/products").then(r=>r.json()).then(setProducts) },[]);
  useEffect(()=>     if (paymentMode==="CASH") { setPlans([]); setFinancingPlanId(""); return; }
    fetch(`/api/financing-rates?mode=${paymentMode}`).then(r=>r.json()).then(setPlans);
  },[paymentMode]);

  const fmt = (v:number) => "$ " + Number(v||0).toLocaleString("es-AR");
  const subtotal = useMemo(()=> items.reduce((a,it)=> a + (Number(it.qty||0)*Number(it.unitPrice||0)), 0), [items]);
  const baseFin = Math.max(0, subtotal - Number(discount||0) - Number(downPayment||0) - Number(coinpay||0));

  function setItem(i:number, patch: Partial<Item>)      setItems(arr=>       const cp = [...arr];
      cp[i] = { ...cp[i], ...patch };
      // si cambió el producto, intento autocompletar precio/nombre
      if (Object.prototype.hasOwnProperty.call(patch, "productId"))          const p = products.find((pp:any)=> pp.id === patch.productId);
        cp[i].unitPrice = Number(p?.salePrice ?? cp[i].unitPrice ?? 0);
        cp[i].name = p?.name ?? cp[i].name;
      }
      return cp;
    });
  }
  function addItem() { setItems(arr=>[...arr, { productId:"", qty:1, unitPrice:0 }]); }
  function removeItem(i:number) { setItems(arr=>arr.filter((_,idx)=>idx!==i)); }

  async function onSave(e:React.FormEvent)      e.preventDefault();
    setSaving(true);
    const payload:any =        clientId, sellerId, allianceId: (allianceId||null), supplierId: (supplierId||null),
      paymentMode, financingPlanId: financingPlanId||null,
      discount: Number(discount||0), downPayment: Number(downPayment||0), coinpay: Number(coinpay||0),
      items: items.filter(it=>it.productId && Number(it.qty)>0).map(it=>({ productId: it.productId, qty: Number(it.qty), unitPrice: Number(it.unitPrice) }))
    };
    const res = await fetch(`/api/orders/${initial.id}`, { method:"PUT", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(payload) });
    setSaving(false);
    if (res.ok) r.push(`/admin/orders/${initial.id}`);
    else alert("No se pudo guardar");
  }

  return (
  <form onSubmit={onSave} className="card" style={{display:"grid", gap:12, padding:12}}>
      {/* Línea 1: cliente, vendedor, alianza */}
      <div style={{display:"grid", gridTemplateColumns:"repeat(3, minmax(220px, 1fr))", gap:8}}>
        <label>Cliente
          <select value={clientId} onChange={e=>setClientId(e.target.value)} required>
            <option value="">-- elegir --</option>
            {clients.map((c:any)=><option key={c.id} value={c.id}>{c.fullName||c.name}</option>)}
          </select>
        </label>
        <label>Vendedor
          <select value={sellerId} onChange={e=>setSellerId(e.target.value)}>
            <option value="">(sin vendedor)</option>
            {sellers.map((s:any)=><option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Alianza
          <select value={allianceId||""} onChange={e=>setAllianceId(e.target.value||"")}>
            <option value="">(sin alianza)</option>
            {alliances.map((a:any)=><option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      </div>

      {/* Línea 2: descuento, anticipo, coinpay */}
      <div style={{display:"grid", gridTemplateColumns:"repeat(3, minmax(180px, 1fr))", gap:8}}>
        <label>Descuento<input type="number" step="1" value={discount} onChange={e=>setDiscount(Number(e.target.value||0))}/></label>
        <label>Anticipo<input type="number" step="1" value={downPayment} onChange={e=>setDownPayment(Number(e.target.value||0))}/></label>
        <label>Coinpay<input type="number" step="1" value={coinpay} onChange={e=>setCoinpay(Number(e.target.value||0))}/></label>
      </div>

      {/* Línea 3: modo, plan, proveedor */}
      <div style={{display:"grid", gridTemplateColumns:"repeat(3, minmax(220px, 1fr))", gap:8}}>
        <label>Modo
          <select value={paymentMode} onChange={e=>setPaymentMode(e.target.value as any)}>
            <option value="CASH">Efectivo</option>
            <option value="OWN_FIN">Financiacion Propia</option>
            <option value="CARD">Tarjeta</option>
            <option value="BANK_FIN">Financiacion Empresa</option>
          </select>
        </label>
        <label>Plan
          <select value={financingPlanId||""} onChange={e=>setFinancingPlanId(e.target.value||"")} disabled={paymentMode==="CASH"}>
            <option value="">-- elegir --</option>
            {plans.map((p:any)=><option key={p.id} value={p.id}>{p.installments} cuotas ({Number(p.interestPct||0)}%)</option>)}
          </select>
        </label>
        <label>Proveedor
          <select value={supplierId||""} onChange={e=>setSupplierId(e.target.value||"")}>
            <option value="">(sin proveedor)</option>
            {suppliers.map((s:any)=><option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      </div>

      {/* Items compactos */}
      <div className="card" style={{padding:8}}>
        <table className="table" style={{fontSize:13}}>
          <thead>
            <tr>
              <th style={{minWidth:220}}>Item</th>
              <th style={{width:80}}>Cant</th>
              <th style={{width:120}}>Precio</th>
              <th style={{width:100}}>Subtotal</th>
              <th style={{width:80}}></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it,idx)=>               const sub = Number(it.qty||0)*Number(it.unitPrice||0);
              return (
                <tr key={idx}>
                  <td>
                    <select value={it.productId} onChange={e=>setItem(idx, { productId: e.target.value })} style={{minWidth:220}}>
                      <option value="">-- elegir --</option>
                      {products.map((p:any)=><option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </td>
                  <td><input type="number" min={1} step={1} value={it.qty} onChange={e=>setItem(idx,{ qty: Number(e.target.value||0) })} style={{width:80}}/></td>
                  <td><input type="number" step="1" value={it.unitPrice} onChange={e=>setItem(idx,{ unitPrice: Number(e.target.value||0) })} style={{width:120}}/></td>
                  <td style={{textAlign:"right"}}>{fmt(sub)}</td>
                  <td><button type="button" className="btn btn-danger" onClick={()=>removeItem(idx)}>Quitar</button></td>
                </tr>
              );
            })}
            <tr><td colSpan={5}><button type="button" className="btn btn-secondary" onClick={addItem}>+ Agregar item</button></td></tr>
          </tbody>
        </table>
      </div>

      {/* Resumen + acciones */}
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
        <div style={{opacity:0.9}}>
          Subtotal: <b>{fmt(subtotal)}</b> — A financiar (subt - desc - antic - coinpay): <b>{fmt(baseFin)}</b>
        </div>
        <div style={{display:"flex", gap:8}}>
          <Link href={`/admin/orders/${initial.id}`} className="btn btn-secondary">Cancelar</Link>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</button>
        </div>
      </div>
    </form>
  );
}