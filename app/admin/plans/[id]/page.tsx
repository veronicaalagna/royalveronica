"use client";
import { useEffect, useState } from "react";
import { safeJson } from "@/lib/http";
import Link from "next/link";

export default function PlanDetail({ params }: { params: { id: string } }) {
  const [plan, setPlan] = useState<any>(null);
  const [amount, setAmount] = useState("100000");

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/plans/${params.id}`);
      setPlan(await safeJson(res));
    })();
  }, [params.id]);

  const [preview, setPreview] = useState<any>(null);
  async function simulate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/plans/preview", {
      method: "POST", headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ amount: Number(amount||0), planId: params.id })
    });
    setPreview(await safeJson(res));
  }

  if (!plan || plan.error) {
    return <main style={{padding:12}}>
  
<p>Error o plan no encontrado</p></main>;
  }

  return (
    <main style={{padding:12, maxWidth: 900, margin:"0 auto"}}>
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap"}}>
        <h1 style={{fontSize:20, fontWeight:700, color:"#e5e7eb", margin:0}}>Plan  {plan.name}</h1>
        <Link href="/admin/plans" className="btn btn-secondary">← Volver</Link>
      </div>

      <div style={{marginTop:8, display:"grid", gap:8, background:"#0b1220", padding:12, borderRadius:8, border:"1px solid #1f2937", color:"#e5e7eb"}}>
        <div>Cuotas: <b>{plan.installments}</b></div>
        <div>Interes anual (bps): <b>{plan.interestBps}</b></div>
        <div>Anticipo minimo (bps): <b>{plan.minDownPctBps}</b></div>
        <div>Activo: <b>{plan.active ? "Si" : "No"}</b></div>
      </div>

      <form onSubmit={simulate} style={{marginTop:12, display:"grid", gridTemplateColumns:"1fr auto", gap:8}}>
        <input type="number" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Monto a financiar" />
        <button className="btn btn-primary" type="submit">Simular</button>
      </form>

      {preview && preview.output && (
        <div style={{marginTop:12}}>
          <div style={{color:"#cbd5e1"}}>Cuota estimada: <b>${preview.output.installment?.toLocaleString?.() || preview.output.installment}</b></div>
          <div style={{color:"#cbd5e1"}}>Interes total: <b>${preview.output.totalInterest?.toLocaleString?.()}</b></div>
          <div style={{color:"#cbd5e1"}}>Total a pagar: <b>${preview.output.totalToPay?.toLocaleString?.()}</b></div>
          <div style={{marginTop:8, overflowX:"auto"}}>
            <table style={{width:"100%", minWidth:600, borderCollapse:"collapse"}}>
              <thead><tr><th className="th">N°</th><th className="th">Capital</th><th className="th">Interes</th><th className="th">Saldo</th></tr></thead>
              <tbody>
                {preview.output.schedule.map((r:any)=>(
                  <tr key={r.n}>
                    <td className="td">{r.n}</td>
                    <td className="td">${r.principal.toLocaleString()}</td>
                    <td className="td">${r.interest.toLocaleString()}</td>
                    <td className="td">${r.balance.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}