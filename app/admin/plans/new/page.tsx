"use client";
import { useState } from "react";
import { safeJson } from "@/lib/http";
import Link from "next/link";

export default function NewPlan() {
  const [name,setName]=useState("");
  const [installments,setInst]=useState("12");
  const [interestBps,setBps]=useState("3000"); // 30% anual
  const [minDownPctBps,setDown]=useState("1000"); // 10%
  const [active,setActive]=useState(true);

  async function onSubmit(e:React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/plans", {
      method:"POST", headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({
        name, installments: Number(installments||0),
        interestBps: Number(interestBps||0),
        minDownPctBps: Number(minDownPctBps||0),
        active
      })
    });
    if (res.ok) location.href="/admin/plans";
    else alert((await safeJson(res) as any)?.error || "Error");
  }

  return (
    <main style={{padding:12, maxWidth:600, margin:"0 auto"}}>
      
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
        <h1 style={{fontSize:20, fontWeight:700, color:"#e5e7eb"}}>Nuevo plan</h1>
        <Link href="/admin/plans" className="btn btn-secondary">← Volver</Link>
      </div>

      <form onSubmit={onSubmit} style={{marginTop:12, display:"grid", gap:8}}>
        <input placeholder="Nombre" value={name} onChange={e=>setName(e.target.value)} required />
        <input type="number" placeholder="Cuotas" value={installments} onChange={e=>setInst(e.target.value)} required />
        <input type="number" placeholder="Interes bps (anual)" value={interestBps} onChange={e=>setBps(e.target.value)} />
        <input type="number" placeholder="Anticipo minimo bps" value={minDownPctBps} onChange={e=>setDown(e.target.value)} />
        <label style={{display:"flex", alignItems:"center", gap:8}}>
          <input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)} />
          Activo
        </label>
        <button className="btn btn-primary" type="submit">Crear</button>
      </form>
    </main>
  );
}