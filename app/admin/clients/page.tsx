import Link from "next/link";
import { prisma } from "@/lib/prisma";
import ClientDeleteButton from "./ClientDeleteButton";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const clients = await prisma.client.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, fullName: true, documentNo: true, phone: true, email: true, createdAt: true },
  });

  return (
    <main style={{ padding: 16, maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Clientes</h1>
        <Link href="/admin/clients/new" className="btn btn-primary">+ Nuevo</Link>
      </div>

      <div className="table-wrap">
        <table className="table rt">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Documento</th>
              <th>Teléfono</th>
              <th>Email</th>
              <th style={{ textAlign: "right" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {clients.map(c => (
              <tr key={c.id}>
                <td>{c.fullName}</td>
                <td>{c.documentNo || "-"}</td>
                <td>{c.phone || "-"}</td>
                <td>{c.email || "-"}</td>
                <td style={{ textAlign: "right" }}>
                  <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
                    <Link href={`/admin/clients/${c.id}`} className="btn btn-success">Ver</Link>
                    <Link href={`/admin/clients/${c.id}?edit=1`} className="btn btn-secondary">Editar</Link>
                    <ClientDeleteButton id={c.id} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}