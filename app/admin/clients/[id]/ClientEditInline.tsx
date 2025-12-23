"use client";
import { useState } from "react";

export default function ClientEditInline({ id, initial }:{ id:string, initial:{ fullName:string; phone:string; email:string; documentNo:string }}) {
  const [fullName, setFullName]   = useState(initial.fullName);
  const [phone, setPhone]         = useState(initial.phone);
  const [email, setEmail]         = useState(initial.email);
  const [documentNo, setDocument] = useState(initial.documentNo);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e:React.FormEvent){
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/clients/${id}`, {
      method: "PATCH",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ fullName, phone, email, documentNo }),
    });
    setBusy(false);
    if (res.ok) location.href = `/admin/clients/${id}`;
    else alert("No se pudo guardar");
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
      <div style={{display:"grid", gap:6}}>
        <label>Nombre completo</label>
        <input className="input" value={fullName} onChange={e=>setFullName(e.target.value)} required />
      </div>
      <div style={{display:"grid", gap:6}}>
        <label>Documento</label>
        <input className="input" value={documentNo} onChange={e=>setDocument(e.target.value)} />
      </div>
      <div style={{display:"grid", gap:6}}>
        <label>Teléfono</label>
        <input className="input" value={phone} onChange={e=>setPhone(e.target.value)} />
      </div>
      <div style={{display:"grid", gap:6}}>
        <label>Email</label>
        <input className="input" value={email} onChange={e=>setEmail(e.target.value)} />
      </div>
      <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Guardando..." : "Guardar"}</button>
        <a href={`/admin/clients/${id}`} className="btn btn-secondary">Cancelar</a>
      </div>
    </form>
  );
}