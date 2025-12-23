import Link from "next/link";
import { prisma } from "@/lib/prisma";

export default async function PlansPage() {
  const plans = await prisma.financingPlan.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <main style={{padding:12, maxWidth:900, margin:"0 auto"}}>
      
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8}}>
        <h1 style={{fontSize:20, fontWeight:700, margin:0, color:"#e5e7eb"}}>Planes de financiacion</h1>
        <Link href="/admin/plans/new" className="btn btn-primary">+ Nuevo</Link>
      </div>
      <div style={{marginTop:12, overflowX:"auto"}}>
        <table style={{width:"100%", minWidth:600, borderCollapse:"collapse"}}>
          <thead>
            <tr>
              <th className="th">Nombre</th>
              <th className="th">Cuotas</th>
              <th className="th">Interes (bps)</th>
              <th className="th">Anticipo min. (bps)</th>
              <th className="th">Activo</th>
              <th className="th">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {plans.map(p => (
              <tr key={p.id}>
                <td className="td">{p.name}</td>
                <td className="td">{p.installments}</td>
                <td className="td">{p.interestBps}</td>
                <td className="td">{p.minDownPctBps}</td>
                <td className="td">{p.active ? "Si" : "No"}</td>
                <td className="td"><Link className="btn btn-success" href={`/admin/plans/${p.id}`}>Ver</Link></td>
              </tr>
            ))}
            {plans.length===0 && <tr><td className="td" colSpan={6}>Sin planes.</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}