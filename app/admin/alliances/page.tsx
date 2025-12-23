import Link from "next/link";
import { prisma } from "@/lib/prisma";
import AllianceRowActions from "./AllianceRowActions";

export const dynamic = "force-dynamic";

function bpsToPct(bps?: number | null) {
  return Number(bps || 0) / 100;
}

export default async function AlliancesPage() {
  const alliances = await prisma.alliance.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, phone: true, email: true, commissionBps: true },
  });

  return (
    <main className="container">
      <div className="toolbar">
        <Link href="/admin" className="btn btn-secondary">← Menu</Link>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Alianzas</h1>
        <Link href="/admin/alliances/new" className="btn btn-primary">+ Nuevo</Link>
      </div>

      <div style={{ marginTop: 12 }}>
        <div className="table-wrap card">
          <table className="table rt">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Telefono</th>
                <th>Email</th>
                <th>% Comision</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {alliances.map((a: any) => (
                <tr key={a.id}>
                  <td data-th="Nombre">{a.name}</td>
                  <td data-th="Telefono">{a.phone ?? "-"}</td>
                  <td data-th="Email">{a.email ?? "-"}</td>
                  <td data-th="% Comision">{bpsToPct(a.commissionBps).toFixed(2)}%</td>
                  <td data-th="Acciones">
                    <div className="row-actions" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {/* El componente maneja Ver / Editar / Eliminar (ya sin “Detalle”) */}
                      <AllianceRowActions alliance={a} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}