"use client";

import { useMemo, useState } from "react";

type InvKind = "PROD" | "SERVICE" | "JV";

function moneyCents(n:number){ return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS" }).format((Number(n||0))/100); }
function parsePesosToCents(s:string): number {
  if (!s) return 0;
  const cleaned = s.replace(/[^\d,.\-]/g,"").replace(/\./g,"").replace(",",".");
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}
function centsToInput(n:number){ return (Number(n||0)/100).toLocaleString("es-AR",{ minimumFractionDigits:2, maximumFractionDigits:2 }); }

export default function ClientInvoicesPanel(props:{
  supplierId: string,
  orderId: string,
  orderCode: string,
  supplierName: string,
  orderItems: { orderItemId:string, productId:string|null, productName:string, qty:number, defaultUnitCostNoVat:number }[],
  initialInvoices: any[]
}){
  const { supplierId, orderId, orderCode, supplierName, orderItems, initialInvoices } = props;

  // --------- CREAR FACTURA ---------
  const [invKind, setInvKind] = useState<InvKind>("PROD");
  const [docType, setDocType] = useState("");
  const [pos, setPos] = useState("");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState<string>("");

  // SERVICE/JV
  const [svcDescription, setSvcDescription] = useState("");
  const [svcNetPesos, setSvcNetPesos] = useState("");
  const [vatPct, setVatPct] = useState<string>("21");

  // PROD draft
  const [prodDraft, setProdDraft] = useState(orderItems.map(it => ({
    include: true,
    orderItemId: it.orderItemId,
    productId: it.productId,
    productName: it.productName,
    qty: it.qty,
    unitCostPesos: centsToInput(it.defaultUnitCostNoVat || 0), // editable
  })));

  const prodNet = useMemo(()=>{
    return prodDraft.filter(l=>l.include)
      .reduce((acc, l) => acc + (parsePesosToCents(l.unitCostPesos) * (Number(l.qty)||0)), 0);
  }, [prodDraft]);

  const svcNet = useMemo(()=> parsePesosToCents(svcNetPesos), [svcNetPesos]);
  const ivaCalc = useMemo(()=>{
    if (invKind==="JV") return 0;
    const v = Number(vatPct || 0);
    const base = invKind==="PROD" ? prodNet : svcNet;
    return Math.round(base * (v/100));
  }, [invKind, vatPct, prodNet, svcNet]);
  const gross = useMemo(()=>{
    const base = invKind==="PROD" ? prodNet : svcNet;
    return invKind==="JV" ? base : (base + ivaCalc);
  }, [invKind, ivaCalc, prodNet, svcNet]);

  function updLine(idx:number, patch:any){
    setProdDraft(prev=>{
      const copy = [...prev];
      copy[idx] = { ...copy[idx], ...patch };
      return copy;
    });
  }

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ok:boolean, text:string}|null>(null);

  async function createInvoice(){
    if (busy) return;
    setBusy(true);
    try{
      let payload:any = {
        type: invKind,
        docType: docType || null,
        pos: pos ? Number(pos) : null,
        number: number || null,
        date: date || null,
      };

      if (invKind === "PROD") {
        const items = prodDraft.filter(l=>l.include).map(l=>({
          productId: l.productId,
          qty: Number(l.qty||0),
          unitCostNoVat: parsePesosToCents(l.unitCostPesos)
        }));
        payload.items = items;
        payload.amountNet = prodNet;
        payload.vatPct = Number(vatPct || 0);
      } else {
        payload.items = [{
          description: svcDescription || (invKind==="JV" ? "JV" : "Servicio"),
          qty: 1,
          unitCostNoVat: svcNet
        }];
        payload.amountNet = svcNet;
        payload.vatPct = invKind==="JV" ? 0 : Number(vatPct || 0);
      }

      const res = await fetch(`/api/orders/${orderId}/invoices`, {
        method: "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Error al crear");

      location.reload();
    }catch(e:any){
      setMsg({ ok:false, text: e?.message || "Error" });
    }finally{
      setBusy(false);
    }
  }

  // --------- LISTADO / EDIT / DELETE ---------
  const [editingId, setEditingId] = useState<string|null>(null);
  const [rows, setRows] = useState<any[]>(initialInvoices || []);

  function rowTotals(iv:any){
    const net = Number(iv?.amountNet ?? 0);
    const type = iv?.type || "SERVICE";
    const vat = Number(iv?.vatPct ?? 0);
    const gross = Number(iv?.amountGrossCents ?? (type==="JV" ? net : (net + Math.round(net * vat / 100))));
    return { net, gross, iva: gross - net };
  }

  async function saveRow(iv:any){
    const body = {
      id: iv.id,
      docType: iv.docType || null,
      pos: iv.pos ?? null,
      number: iv.number || null,
      date: iv.date || null,
      vatPct: iv.vatPct ?? null,
      amountNet: iv.amountNet ?? null,
    };
    const res = await fetch(`/api/orders/${orderId}/invoices`, {
      method: "PUT",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) { alert(data?.error || "Error al guardar"); return; }
    location.reload();
  }

  async function deleteRow(id:string){
    if (!confirm("¿Eliminar factura? Esta acción no se puede deshacer.")) return;
    const res = await fetch(`/api/orders/${orderId}/invoices`, {
      method: "DELETE",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ id })
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) { alert(data?.error || "Error al eliminar"); return; }
    location.reload();
  }

  return (
    <div className="space-y-4">
      {/* === Crear factura === */}
      <section className="card" style={{ padding: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Crear factura del proveedor</h2>

        {/* Metadatos */}
        <div style={{ display:"grid", gap:8, gridTemplateColumns:"1fr 1fr 1fr" }}>
          <input className="input" placeholder="Tipo (A/B/C…)" value={docType} onChange={e=>setDocType(e.target.value)} />
          <input className="input" placeholder="Pto. Vta."  value={pos} onChange={e=>setPos(e.target.value)} />
          <input className="input" placeholder="Número"     value={number} onChange={e=>setNumber(e.target.value)} />
          <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} />
        </div>

        {/* Selector de tipo + IVA */}
        <div style={{ display:"flex", gap:8, alignItems:"center", marginTop:8 }}>
          {(["PROD","SERVICE","JV"] as InvKind[]).map(k=>(
            <button key={k}
              onClick={()=>setInvKind(k)}
              className="btn"
              style={{ border:"1px solid #ccc", background: invKind===k ? "#eee" : "#fff" }}
            >
              {k==="PROD"?"Producto":k==="SERVICE"?"Servicio":"JV (sin IVA)"}
            </button>
          ))}
          <div style={{ marginLeft:"auto" }}>
            {invKind!=="JV" ? (
              <>IVA % <input className="input" style={{ width:80, textAlign:"right" }} value={vatPct} onChange={e=>setVatPct(e.target.value)} /></>
            ): <>JV sin IVA (0%)</>}
          </div>
        </div>

        {/* Contenido según tipo */}
        {invKind==="PROD" ? (
          <div className="table-wrap card" style={{ marginTop:8 }}>
            <table className="table rt">
              <thead>
                <tr>
                  <th>Usar</th>
                  <th>Producto</th>
                  <th style={{ textAlign:"right" }}>Cant.</th>
                  <th style={{ textAlign:"right" }}>Costo unit. (ARS)</th>
                  <th style={{ textAlign:"right" }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {prodDraft.map((l,idx)=>(
                  <tr key={l.orderItemId}>
                    <td><input type="checkbox" checked={l.include} onChange={e=>updLine(idx,{ include:e.target.checked })} /></td>
                    <td>{l.productName}</td>
                    <td style={{ textAlign:"right" }}>{l.qty}</td>
                    <td style={{ textAlign:"right" }}>
                      <input className="input" style={{ width:120, textAlign:"right" }}
                        value={l.unitCostPesos} onChange={e=>updLine(idx,{ unitCostPesos:e.target.value })}/>
                    </td>
                    <td style={{ textAlign:"right" }}>
                      {moneyCents(parsePesosToCents(l.unitCostPesos) * (Number(l.qty)||0))}
                    </td>
                  </tr>
                ))}
                {prodDraft.length===0 && <tr><td colSpan={5} style={{ opacity:0.6, textAlign:"center" }}>Sin renglones</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ display:"grid", gap:8, gridTemplateColumns:"2fr 1fr", marginTop:8 }}>
            <input className="input" placeholder={invKind==="JV"?"Detalle (JV)":"Detalle del servicio"} value={svcDescription} onChange={e=>setSvcDescription(e.target.value)} />
            <input className="input" placeholder="Importe neto (ARS)" style={{ textAlign:"right" }} value={svcNetPesos} onChange={e=>setSvcNetPesos(e.target.value)} />
          </div>
        )}

        {/* Totales */}
        <div style={{ display:"grid", gap:8, gridTemplateColumns:"1fr 1fr 1fr", marginTop:8 }}>
          <div className="card" style={{ padding:8 }}>Neto: <strong>{moneyCents(invKind==="PROD"?prodNet:svcNet)}</strong></div>
          <div className="card" style={{ padding:8 }}>IVA: <strong>{moneyCents(invKind==="JV"?0:ivaCalc)}</strong></div>
          <div className="card" style={{ padding:8 }}>Total: <strong>{moneyCents(gross)}</strong></div>
        </div>

        {msg && <div style={{ marginTop:8, color: msg.ok ? "green" : "crimson" }}>{msg.text}</div>}

        <div style={{ marginTop:8 }}>
          <button className="btn btn-primary" disabled={busy} onClick={createInvoice}>
            {busy ? "Guardando…" : "Crear factura"}
          </button>
        </div>
      </section>

      {/* === Listado facturas === */}
      <section className="card" style={{ padding: 12 }}>
        <h3 style={{ fontWeight:700, marginBottom:8 }}>Facturas de la orden</h3>
        <div className="table-wrap card">
          <table className="table rt">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Comprobante</th>
                <th>Fecha</th>
                <th style={{ textAlign:"right" }}>Neto</th>
                <th style={{ textAlign:"right" }}>IVA</th>
                <th style={{ textAlign:"right" }}>Total</th>
                <th style={{ textAlign:"right" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rows.length===0 && <tr><td colSpan={7} style={{ textAlign:"center", opacity:.6 }}>Sin facturas aún</td></tr>}
              {rows.map(iv=>{
                const editing = editingId===iv.id;
                const t = rowTotals(iv);
                return (
                  <tr key={iv.id}>
                    <td>{iv.type==="PROD"?"Producto":iv.type==="SERVICE"?"Servicio":"JV"}</td>
                    <td>
                      {editing ? (
                        <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                          <input className="input" style={{ width:60 }} value={iv.docType ?? ""} onChange={e=>setRows(rs=>rs.map(r=>r.id===iv.id?{...r, docType:e.target.value}:r))}/>
                          <input className="input" style={{ width:70, textAlign:"right" }} value={iv.pos ?? ""} onChange={e=>setRows(rs=>rs.map(r=>r.id===iv.id?{...r, pos: e.target.value ? Number(e.target.value):null}:r))}/>
                          <input className="input" style={{ width:120 }} value={iv.number ?? ""} onChange={e=>setRows(rs=>rs.map(r=>r.id===iv.id?{...r, number:e.target.value}:r))}/>
                        </div>
                      ) : (<>{iv.docType ?? ""} {iv.pos!=null?String(iv.pos).padStart(4,"0"):"----"}-{iv.number ?? "------"}</>)}
                    </td>
                    <td>
                      {editing ? (
                        <input className="input" type="date" value={iv.date?.slice?.(0,10) ?? ""} onChange={e=>setRows(rs=>rs.map(r=>r.id===iv.id?{...r, date:e.target.value}:r))}/>
                      ) : (iv.date?.slice?.(0,10) ?? "-")}
                    </td>
                    <td style={{ textAlign:"right" }}>
                      {editing ? (
                        <input className="input" style={{ width:110, textAlign:"right" }} value={centsToInput(iv.amountNet ?? 0)}
                          onChange={e=>setRows(rs=>rs.map(r=>r.id===iv.id?{...r, amountNet: parsePesosToCents(e.target.value)}:r))}/>
                      ) : moneyCents(t.net)}
                    </td>
                    <td style={{ textAlign:"right" }}>
                      {iv.type==="JV" ? moneyCents(0) : (
                        editing ? (
                          <input className="input" style={{ width:70, textAlign:"right" }} value={iv.vatPct ?? 0}
                            onChange={e=>setRows(rs=>rs.map(r=>r.id===iv.id?{...r, vatPct: e.target.value ? Number(e.target.value): null}:r))}/>
                        ) : moneyCents(t.gross - t.net)
                      )}
                    </td>
                    <td style={{ textAlign:"right" }}>{moneyCents(t.gross)}</td>
                    <td style={{ textAlign:"right" }}>
                      {editing ? (
                        <>
                          <button className="btn btn-success" onClick={()=>saveRow(rows.find(r=>r.id===iv.id))}>Guardar</button>
                          <button className="btn" onClick={()=>setEditingId(null)} style={{ marginLeft:6 }}>Cancelar</button>
                        </>
                      ) : (
                        <>
                          <button className="btn btn-secondary" onClick={()=>setEditingId(iv.id)}>Editar</button>
                          <button className="btn btn-danger" style={{ marginLeft:6 }} onClick={()=>deleteRow(iv.id)}>Eliminar</button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}