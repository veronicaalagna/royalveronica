import Link from "next/link";
import { prisma } from "@/lib/prisma";
import PlanDeleteButton from "./PlanDeleteButton";
const bpsToPct = (bps: number | null | undefined) => Number(bps || 0) / 100;

export default async function PlansPage() {
  const plans = await prisma.financingPlan.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <main style={{ padding: 16, maxWidth: 900, margin: "0 auto" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>
          Planes de financiacion
        </h1>
        <Link href="/admin/financing-plans/new" className="btn btn-primary">
          + Nuevo
        </Link>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Cuotas</th>
              <th>Interes %</th>
              <th>Anticipo min. %</th>
              <th>Activo</th>
              <th style={{ width: 180 }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.installments}</td>
                <td>{bpsToPct(p.interestBps).toFixed(2)}%</td>
                <td>{bpsToPct(p.minDownPctBps).toFixed(2)}%</td>
                <td>{p.active ? "Si" : "No"}</td>
                <td>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link
                      href={`/admin/financing-plans/${p.id}`}
                      className="btn btn-success"
                    >
                      Editar
                    </Link>
                    <PlanDeleteButton id={p.id} />
                  </div>
                </td>
              </tr>
            ))}
            {plans.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: "12px 8px" }}>
                  Sin planes aun.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
