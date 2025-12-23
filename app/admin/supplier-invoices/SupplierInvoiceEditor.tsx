"use client";
import { useMemo, useState } from "react";

type Item = {
  id?: string;
  productId?: string | null;
  productName?: string | null;
  description: string;
  qty: number;
  unitCost: number;
};

type Props = {
  initial: any;
};

function money(n:number){ return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(n||0); }

export default function SupplierInvoiceEditor({ initial }: Props) {
  const [number, setNumber] = useState<string>(initial.number || "");
  const [issueDate, setIssueDate] = useState<string>(initial.issueDate ? String(new Date(initial.issueDate)).slice(0,10) : "");
  const [notes, setNotes] = useState<string>(initial.notes || "");
  const [type, setType] = useState<"PRODUCTS"|"SERVICES"|"JV">(initial.type);
  const [vatBps, setVatBps] = useState<number>(type==="JV" ? 0 : Number(initial.vatBps || 2100));
  const [items, setItems] = useState<Item[]>(
    (initial.items || []).map((it:any)=>({
      id: it.id, productId: it.productId ?? null, productName: it.product?.name ?? null,
      description: it.description ?? it.product?.name ?? "-", qty: Number(it.qty||1), unitCost: Number(it.unitCost||0)
    }))
  );
  const [busy, setBusy] = useState(false);

  const totals = useMemo(()=>{
    const subtotal = items.reduce((a,i)=> a + (Number(i.qty||0)*Number(i.unitCost||0)), 0);
    const vat = type==="JV" ? 0 : Math.round(subtotal*(Number(vatBps||0)/10000));
    return { subtotal, vat, total: subtotal + vat };
  },[items, type, vatBps]);

  function setItem(idx:number, patch:Partial<Item>){
    setItems(arr => arr.map((x,i)=> i===idx ? { ...x, ...patch } : x));
  }
  function addItem(){
    setItems(arr => [...arr, { description:"", qty:1, unitCost:0 }]);
  }
  function delItem(idx:number){
    setItems(arr => arr.filter((_,i)=> i!==idx));
  }

  async function onSave(){
    if (busy) return;
    setBusy(true);
    try{
      const res = await fetch(`/api/supplier-invoices/${initial.id}`, {
        method: "PATCH",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify({
          number: number || null,
          issueDate: issueDate || null,
          notes: notes || null,
          type,
          vatBps: type==="JV" ? 0 : Number(vatBps||0),
          items: items.map(i=>({
            productId: i.productId ?? null,
            description: i.description,
            qty: Number(i.qty||1),
            unitCost: Number(i.unitCost||0),
          }))
        })
      });
      if(!res.ok){
        const t = await res.text();
        throw new Error(t||"Error HTTP");
      }
      location.reload();
    }catch(e){
      console.error(e);
      alert("No se pudo guardar la factura.");
    }finally{
      setBusy(false);
    }
  }

  async function onDelete(){
    if (!confirm("¿Eliminar factura de proveedor? Esta acción no se puede deshacer.")) return;
    const res = await fetch(`/api/supplier-invoices/${initial.id}`, { method: "DELETE" });
    if (res.ok){
      // si venimos con ?orderId, volvemos al listado filtrado
      const url = new URL(location.href);
      const orderId = url.searchParams.get("orderId");
      if (orderId) location.href = `/admin/supplier-invoices?orderId=${orderId}`;
      else location.href = `/admin/supplier-invoices`;
    } else {
      alert("No se pudo eliminar.");
    }
  }

  return (
    <div className="card" style={{ padding: 12, display:"grid", gap:12 }}>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(220px,1fr))", gap:12 }}>
        <div>
          <div className="label">Orden</div>
          <div>{initial.order?.code ?? initial.orderId}</div>
        </div>
        <div>
          <div className="label">Proveedor</div>
          <div>{initial.supplier?.name ?? "-"}</div>
        </div>
        <div>
          <div className="label">Tipo</div>
          <select value={type} onChange={e=> setType(e.target.value as any)}>
            <option value="PRODUCTS">PRODUCTOS</option>
            <option value="SERVICES">SERVICIOS</option>
            <option value="JV">JV (sin IVA)</option>
          </select>
        </div>

        <div>
          <div className="label">Factura Nº</div>
          <input value={number} onChange={e=>setNumber(e.target.value)} placeholder="Opcional" />
        </div>
        <div>
          <div className="label">Fecha</div>
          <input type="date" value={issueDate} onChange={e=> setIssueDate(e.target.value)} />
        </div>
        <div>
          <div className="label">IVA (bps)</div>
          <input type="number" min={0} step={100} value={type==="JV" ? 0 : vatBps} onChange={e=> setVatBps(Number(e.target.value||0))} disabled={type==="JV"} />
          <small style={{ opacity:0.8 }}>2100 = 21%</small>
        </div>
      </div>

      <div>
        <div className="label">Notas</div>
        <textarea value={notes} onChange={e=> setNotes(e.target.value)} rows={3} />
      </div>

      <div className="table-wrap">
        <table className="table rt">
          <thead>
            <tr>
              <th style={{ width: "45%" }}>Descripción</th>
              <th>Producto</th>
              <th style={{ textAlign:"right" }}>Cant.</th>
              <th style={{ textAlign:"right" }}>Costo unit.</th>
              <th style={{ textAlign:"right" }}>Importe</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, idx)=>(
              <tr key={idx}>
                <td data-th="Descripción">
                  <input value={it.description} onChange={e=> setItem(idx, { description: e.target.value })} />
                </td>
                <td data-th="Producto">{it.productName ?? "-"}</td>
                <td data-th="Cant." style={{ textAlign:"right" }}>
                  <input type="number" min={1} step={1} value={it.qty} onChange={e=> setItem(idx, { qty: Number(e.target.value||1) })} style={{ width: 90, textAlign:"right" }} />
                </td>
                <td data-th="Costo unit." style={{ textAlign:"right" }}>
                  <input type="number" min={0} step={1} value={it.unitCost} onChange={e=> setItem(idx, { unitCost: Number(e.target.value||0) })} style={{ width: 120, textAlign:"right" }} />
                </td>
                <td data-th="Importe" style={{ textAlign:"right" }}>
                  {money((Number(it.qty||0)*Number(it.unitCost||0)))}
                </td>
                <td>
                  <button className="btn btn-danger" onClick={()=> delItem(idx)}>Borrar</button>
                </td>
              </tr>
            ))}
            {items.length===0 && <tr><td colSpan={6} style={{ opacity:0.7, padding:10 }}>Sin ítems</td></tr>}
          </tbody>
        </table>
        <div style={{ marginTop:8 }}>
          <button className="btn btn-secondary" onClick={addItem}>+ Ítem</button>
        </div>
      </div>

      <div style={{ display:"flex", gap:16, justifyContent:"flex-end" }}>
        <div><b>Subtotal:</b> {money(totals.subtotal)}</div>
        <div><b>IVA:</b> {money(totals.vat)}</div>
        <div><b>Total:</b> {money(totals.total)}</div>
      </div>

      <div style={{ display:"flex", gap:8 }}>
        <button className="btn btn-primary" disabled={busy} onClick={onSave}>{busy ? "Guardando..." : "Guardar"}</button>
        <button className="btn btn-danger" disabled={busy} onClick={onDelete}>Eliminar</button>
      </div>
    </div>
  );
}