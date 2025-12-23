"use client";

import { useEffect, useMemo, useState } from "react";

type InvKind = "PROD" | "SERVICE" | "JV";

function moneyCents(n: number){ 
  const v = Math.round(Number(n||0));
  const abs = Math.abs(v);
  const s = abs.toString();
  const int = s.slice(0, -2) || "0";
  const dec = s.slice(-2).padStart(2,"0");
  const sign = v < 0 ? "-" : "";
  return `${sign}${Number(int).toLocaleString("es-AR")},${dec}`;
}
function money(n:number){ return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS" }).format(n/100); }

function parsePesosToCents(txt:string):number{
  if(!txt) return 0;
  let s = txt.replace(/\./g,"").replace(/\s/g,"").replace(/ARS|\$/gi,"").trim();
  s = s.replace(/,/g,".");
  const n = Number(s);
  if(isNaN(n)) return 0;
  return Math.round(n*100);
}
function centsToInput(cents:number){ 
  return (cents??0)/100; 
}

export default function SupplierInvoicesPanel({
  orderId,
  orderCode,
  initialItems,
  suppliers
}:{
  orderId: string;
  orderCode: string;
  initialItems: { orderItemId:string; productId:string|null; productName:string; qty:number; unitCostPesos:string; include:boolean; }[];
  suppliers: { id:string; name:string }[];
}){
  // Form alta
  const [supplierId, setSupplierId] = useState<string>("");
  const [docType, setDocType] = useState<string>("");
  const [pos, setPos] = useState<string>("");
  const [number, setNumber] = useState<string>("");
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0,10));
  const [invKind, setInvKind] = useState<InvKind>("PROD");
  const [vatPct, setVatPct] = useState<string>("21");

  // PROD draft
  const [prodDraft, setProdDraft] = useState(initialItems || []);
  const updLine = (idx:number, patch:Partial<typeof prodDraft[number]>)=>{
    setProdDraft(prev => prev.map((l,i)=> i===idx ? {...l, ...patch} : l));
  };
  const prodTotals = useMemo(()=>{
    const net = prodDraft.filter(x=>x.include).reduce((acc,l)=> acc + parsePesosToCents(l.unitCostPesos) * (l.qty||0), 0);
    const iva = invKind==="JV" ? 0 : Math.round(net * (Number(vatPct||"0")/100));
    const gross = net + iva;
    return { net, iva, gross };
  },[prodDraft, vatPct, invKind]);

  // SERVICE / JV
  const [svcDescription, setSvcDescription] = useState<string>("");
  const [svcNetPesos, setSvcNetPesos] = useState<string>("");
  const svcTotals = useMemo(()=>{
    const net = parsePesosToCents(svcNetPesos);
    const iva = invKind==="JV" ? 0 : Math.round(net * (Number(vatPct||"0")/100));
    const gross = net + iva;
    return { net, iva, gross };
  },[svcNetPesos, vatPct, invKind]);

  // Lista de facturas
  const [invLoading, setInvLoading] = useState<boolean>(false);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [editId, setEditId] = useState<string|null>(null);
  const [invBusy, setInvBusy] = useState<boolean>(false);
  const [invMsg, setInvMsg] = useState<{ok:boolean; text:string}|null>(null);

  async function loadInvoices(){
    setInvLoading(true);
    try{
      const res = await fetch(`/api/orders/${orderId}/supplier-invoices`, { cache: "no-store" });
      const data = await res.json();
      setInvoices(data?.items || []);
    } finally { setInvLoading(false); }
  }
  useEffect(()=>{ loadInvoices(); },[]);

  function calcTotalsFrom(iv:any){
    if(iv.kind === "PROD"){
      const net = (iv.items||[]).reduce((acc:any, it:any)=> acc + Number(it.unitCostCents||0) * Number(it.qty||0), 0);
      const iva = Math.round(net * (Number(iv.vatPct||0)/100));
      return { net, iva, total: net + iva };
    } else {
      const net = Number(iv.amountNet||0);
      const iva = iv.kind==="JV" ? 0 : Math.round(net * (Number(iv.vatPct||0)/100));
      return { net, iva, total: net + iva };
    }
  }

  function setInvoiceLocal(id:string, patch:any){
    setInvoices(prev => prev.map(x => x.id===id ? { ...x, ...patch } : x));
  }

  function setItemLocal(invoiceId:string, itemId:string, patch:any){
    setInvoices(prev => prev.map(x => {
      if (x.id !== invoiceId) return x;
      return {
        ...x,
        items: (x.items||[]).map((it:any)=> it.id===itemId ? { ...it, ...patch } : it)
      }
    }));
  }

  async function submitInvoice(){
    if(!supplierId){ setInvMsg({ok:false, text:"Elegí un proveedor."}); return; }
    setInvBusy(true); setInvMsg(null);
    try{
      const body:any = {
        supplierId, docType, pos: pos? Number(pos):null, number, date, kind: invKind,
        vatPct: invKind==="JV" ? 0 : (vatPct? Number(vatPct):null),
      };
      if(invKind==="PROD"){
        body.items = prodDraft.filter(x=>x.include).map(x => ({
          orderItemId: x.orderItemId,
          qty: x.qty,
          unitCostCents: parsePesosToCents(x.unitCostPesos),
          productId: x.productId
        }));
        if(body.items.length===0){ setInvMsg({ok:false, text:"Seleccioná al menos un renglón de producto."}); setInvBusy(false); return; }
      } else {
        body.amountNet = parsePesosToCents(svcNetPesos);
        body.description = svcDescription||null;
      }

      const res = await fetch(`/api/orders/${orderId}/supplier-invoices`, {
        method: "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify(body)
      });
      if(res.ok){
        setSupplierId("");
        setDocType(""); setPos(""); setNumber("");
        setSvcDescription(""); setSvcNetPesos("");
        setProdDraft(initialItems||[]);
        await loadInvoices();
        setInvMsg({ok:true, text:"Factura creada"});
      }else{
        const t = await res.text().catch(()=> "");
        setInvMsg({ok:false, text: "Error al crear: " + (t||res.statusText)});
      }
    } finally { setInvBusy(false); }
  }

  async function saveRow(iv:any){
    const payload:any = {
      docType: iv.docType ?? null,
      pos: (iv.pos===""||iv.pos===null||iv.pos===undefined) ? null : Number(iv.pos),
      number: iv.number ?? null,
      date: iv.date ?? null,
      vatPct: iv.kind==="JV" ? 0 : (iv.vatPct===""||iv.vatPct===null||iv.vatPct===undefined ? null : Number(iv.vatPct)),
    };
    if(iv.kind!=="PROD"){
      payload.amountNet = (iv.amountNet===undefined || iv.amountNet===null) ? null : Number(iv.amountNet);
    } else {
      // enviar items editados (unitCostCents / qty)
      payload.items = (iv.items||[]).map((it:any)=>({
        id: it.id,
        unitCostCents: Number(it.unitCostCents||0),
        qty: Number(it.qty||0),
      }));
    }
    const res = await fetch(`/api/supplier-invoices/${iv.id}`, {
      method: "PATCH",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify(payload)
    });
    if(res.ok){ setEditId(null); await loadInvoices(); }
    else { alert("No se pudo guardar cambios"); }
  }

  async function deleteRow(id:string){
    if(!confirm("¿Eliminar factura?")) return;
    const res = await fetch(`/api/supplier-invoices/${id}`, { method: "DELETE" });
    if(res.ok){ await loadInvoices(); }
    else { alert("No se pudo eliminar"); }
  }

  const invoiceSums = useMemo(()=>{
    const sums = { PROD:0, SERVICE:0, JV:0, TOTAL:0 };
    for(const iv of invoices){
      const t = calcTotalsFrom(iv);
      sums[iv.kind as "PROD"|"SERVICE"|"JV"] += t.total;
      sums.TOTAL += t.total;
    }
    return sums;
  },[invoices]);

  return (
    <div>
      {/* CREAR FACTURA */}
      <section style={{marginTop:8, display:"grid", gap:12, border:"1px solid #e5e7eb", borderRadius:12, padding:16}}>
        <h2 style={{fontSize:18, fontWeight:600}}>Crear factura del proveedor</h2>

        {/* Proveedor + datos */}
        <div style={{display:"grid", gap:8}}>
          <div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8}}>
            <select value={supplierId} onChange={e=>setSupplierId(e.target.value)} className="input">
              <option value="">— Elegí proveedor —</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:6}}>
              <input className="input" placeholder="Tipo (A/B/C…)" value={docType} onChange={e=>setDocType(e.target.value)} />
              <input className="input" placeholder="Pto. Vta." value={pos} onChange={e=>setPos(e.target.value)} />
              <input className="input" placeholder="Número" value={number} onChange={e=>setNumber(e.target.value)} />
            </div>
            <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} />
          </div>
        </div>

        {/* Selector tipo + IVA */}
        <div style={{display:"flex", gap:8, alignItems:"center"}}>
          {(["PROD","SERVICE","JV"] as InvKind[]).map(k => (
            <button key={k} onClick={()=>setInvKind(k)} className="btn btn-secondary" style={{borderColor: invKind===k? "#16a34a":"#d1d5db", color: invKind===k? "#16a34a":"inherit"}}>
              {k==="PROD"?"Producto":k==="SERVICE"?"Servicio":"JV (sin IVA)"}
            </button>
          ))}
          <div style={{marginLeft:"auto"}}>
            {invKind!=="JV" ? (
              <span>
                IVA %{" "}
                <input style={{width:80}} className="input" value={vatPct} onChange={e=>setVatPct(e.target.value)} placeholder="21" />
              </span>
            ) : <span>JV sin IVA (0%)</span>}
          </div>
        </div>

        {/* Contenido según tipo */}
        {invKind==="PROD" ? (
          <>
            <div className="table-wrap card" style={{overflowX:"auto"}}>
              <table className="table rt">
                <thead>
                  <tr>
                    <th>Usar</th>
                    <th>Producto</th>
                    <th style={{textAlign:"right"}}>Cantidad</th>
                    <th style={{textAlign:"right"}}>Costo unit. (ARS)</th>
                    <th style={{textAlign:"right"}}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {prodDraft.map((l, idx)=>(
                    <tr key={l.orderItemId || idx}>
                      <td style={{textAlign:"center"}}>
                        <input type="checkbox" checked={l.include} onChange={e=>updLine(idx,{ include: e.target.checked })}/>
                      </td>
                      <td>{l.productName}</td>
                      <td style={{textAlign:"right"}}>{l.qty}</td>
                      <td style={{textAlign:"right"}}>
                        <input className="input" style={{width:120, textAlign:"right"}} value={l.unitCostPesos} onChange={e=>updLine(idx,{ unitCostPesos: e.target.value })}/>
                      </td>
                      <td style={{textAlign:"right"}}>${moneyCents(parsePesosToCents(l.unitCostPesos) * l.qty)}</td>
                    </tr>
                  ))}
                  {prodDraft.length===0 && <tr><td colSpan={5} style={{textAlign:"center", opacity:0.8}}>No hay renglones en la orden.</td></tr>}
                </tbody>
              </table>
            </div>

            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8}}>
              <div className="card" style={{padding:10}}>Neto: <strong>{money(prodTotals.net)}</strong></div>
              <div className="card" style={{padding:10}}>IVA ({vatPct||0}%): <strong>{money(prodTotals.iva)}</strong></div>
              <div className="card" style={{padding:10}}>Total factura: <strong>{money(prodTotals.gross)}</strong></div>
            </div>
          </>
        ) : (
          <>
            <div style={{display:"grid", gridTemplateColumns:"2fr 1fr", gap:8}}>
              <input className="input" placeholder={invKind==="JV"?"Detalle (JV)":"Detalle del servicio"} value={svcDescription} onChange={e=>setSvcDescription(e.target.value)} />
              <input className="input" placeholder="Importe neto (ARS)" value={svcNetPesos} onChange={e=>setSvcNetPesos(e.target.value)} style={{textAlign:"right"}} />
            </div>
            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8}}>
              <div className="card" style={{padding:10}}>{invKind==="JV"?"Importe (final)":"Neto"}: <strong>{money(svcTotals.net)}</strong></div>
              <div className="card" style={{padding:10}}>IVA: <strong>{money(svcTotals.iva)}</strong></div>
              <div className="card" style={{padding:10}}>Total factura: <strong>{money(svcTotals.total)}</strong></div>
            </div>
          </>
        )}

        {invMsg && (
          <div className="card" style={{padding:10, borderColor: invMsg.ok ? "#16a34a" : "#ef4444", color: invMsg.ok ? "#16a34a" : "#ef4444"}}>
            {invMsg.text}
          </div>
        )}

        <div>
          <button disabled={invBusy} onClick={submitInvoice} className="btn btn-primary">
            {invBusy ? "Creando factura…" : "Crear factura"}
          </button>
        </div>
      </section>

      {/* LISTADO */}
      <section style={{marginTop:16, display:"grid", gap:12, border:"1px solid #e5e7eb", borderRadius:12, padding:16}}>
        <div style={{display:"flex", alignItems:"center", justifyContent:"space-between"}}>
          <h3 style={{fontSize:16, fontWeight:600}}>Facturas de la orden</h3>
          {invLoading && <span style={{opacity:0.7}}>Cargando…</span>}
        </div>

        <div className="table-wrap card" style={{overflowX:"auto"}}>
          <table className="table rt">
            <thead>
              <tr>
                <th>Proveedor</th>
                <th>Tipo</th>
                <th>Comprobante</th>
                <th>Fecha</th>
                <th style={{textAlign:"right"}}>Neto</th>
                <th style={{textAlign:"right"}}>IVA</th>
                <th style={{textAlign:"right"}}>Total</th>
                <th style={{textAlign:"right"}}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length===0 && <tr><td colSpan={8} style={{textAlign:"center", opacity:0.7}}>Sin facturas aún.</td></tr>}
              {invoices.map(iv => {
                const editing = editId === iv.id;
                const totals = calcTotalsFrom(iv);
                return (
                  <tr key={iv.id}>
                    <td>{iv.supplier?.name || "-"}</td>
                    <td>{iv.kind === "PROD" ? "Producto" : iv.kind === "SERVICE" ? "Servicio" : "JV"}</td>
                    <td>
                      {editing ? (
                        <div style={{display:"flex", gap:6, flexWrap:"wrap"}}>
                          <input className="input" style={{width:60}} value={iv.docType||""} onChange={e=>setInvoiceLocal(iv.id, { docType: e.target.value })} />
                          <input className="input" style={{width:60}} value={iv.pos?.toString()||""} onChange={e=>setInvoiceLocal(iv.id, { pos: e.target.value? Number(e.target.value): null })} />
                          <input className="input" style={{width:120}} value={iv.number||""} onChange={e=>setInvoiceLocal(iv.id, { number: e.target.value })} />
                        </div>
                      ) : (<>{(iv.docType||"")} {iv.pos? String(iv.pos).padStart(4,"0"): "----"}-{iv.number||"------"}</>)}
                    </td>
                    <td>
                      {editing ? (
                        <input className="input" type="date" value={iv.date || ""} onChange={e=>setInvoiceLocal(iv.id, { date: e.target.value })}/>
                      ) : (iv.date || "-")}
                    </td>
                    <td style={{textAlign:"right"}}>${money(totals.net)}</td>
                    <td style={{textAlign:"right"}}>{iv.kind==="JV" ? "$0,00" : <>${money(totals.iva)}</>}</td>
                    <td style={{textAlign:"right"}}>${money(totals.total)}</td>
                    <td style={{textAlign:"right"}}>
                      {editing ? (
                        <>
                          <button className="btn btn-success" onClick={()=>saveRow(iv)} style={{marginRight:6}}>Guardar</button>
                          <button className="btn btn-secondary" onClick={()=>setEditId(null)}>Cancelar</button>
                        </>
                      ) : (
                        <>
                          <button className="btn btn-secondary" onClick={()=>setEditId(iv.id)} style={{marginRight:6}}>Editar</button>
                          <button className="btn btn-danger" onClick={()=>deleteRow(iv.id)}>Eliminar</button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Si estoy editando una factura PROD, muestro editor de ítems */}
        {(() => {
          const iv = invoices.find(x => x.id === editId);
          if (!iv || iv.kind !== "PROD") return null;
          return (
            <div className="card" style={{padding:12}}>
              <div style={{fontWeight:600, marginBottom:8}}>Ítems de la factura (editar costo unitario)</div>
              <div className="table-wrap" style={{overflowX:"auto"}}>
                <table className="table rt">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th style={{textAlign:"right"}}>Cantidad</th>
                      <th style={{textAlign:"right"}}>Costo unit. (ARS)</th>
                      <th style={{textAlign:"right"}}>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(iv.items||[]).map((it:any)=>(
                      <tr key={it.id}>
                        <td>{it.productName || it.product?.name || "-"}</td>
                        <td style={{textAlign:"right"}}>{it.qty}</td>
                        <td style={{textAlign:"right"}}>
                          <input
                            className="input"
                            style={{width:120, textAlign:"right"}}
                            value={centsToInput(it.unitCostCents)}
                            onChange={e=>setItemLocal(iv.id, it.id, { unitCostCents: Math.round(Number(e.target.value||0)*100) })}
                          />
                        </td>
                        <td style={{textAlign:"right"}}>${money(Number(it.unitCostCents||0) * Number(it.qty||0))}</td>
                      </tr>
                    ))}
                    {(iv.items||[]).length===0 && <tr><td colSpan={4} style={{textAlign:"center", opacity:0.7}}>Sin ítems</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        <div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:8}}>
          <div className="card" style={{padding:10}}>Total facturas de Productos: <strong>{money(invoiceSums.PROD)}</strong></div>
          <div className="card" style={{padding:10}}>Total facturas de Servicios: <strong>{money(invoiceSums.SERVICE)}</strong></div>
          <div className="card" style={{padding:10}}>Total facturas JV: <strong>{money(invoiceSums.JV)}</strong></div>
          <div className="card" style={{padding:10}}>Total general facturas: <strong>{money(invoiceSums.TOTAL)}</strong></div>
        </div>
      </section>
    </div>
  );
}