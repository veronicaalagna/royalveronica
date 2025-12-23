import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SellerDeleteButton from "./SellerDeleteButton";

export const dynamic = "force-dynamic";

function bpsToPct(bps?: number) {
  return (Number(bps || 0) / 100).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default async function SellersPage() {
  const sellers = await prisma.seller.findMany({
    select: { id: true, fullName: true, phone: true, email: true, commissionBps: true },
    orderBy: { fullName: "asc" },
  });

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Vendedores</h1>
        <Link href="/admin/sellers/new" className="btn btn-primary">+ Nuevo vendedor</Link>
      </div>

      <div style={{ marginTop: 12 }}>
        <table className="table">
          <thead>
            <tr>
              <th style={{maxWidth:220,whiteSpace:"nowrap"}}>Vendedor</th>
              <th style={{ width: "18%" }}>Teléfono</th>
              <th style={{ width: "24%" }}>Email</th>
              <th style={{ width: "10%", textAlign: "right" }}>Comisión %</th>
              <th style={{ width: "14%", textAlign: "right" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {sellers.map((s) => (
              <tr key={s.id}>
                <td>{s.fullName || "-"}</td>
                <td>{s.phone || "-"}</td>
                <td>{s.email || "-"}</td>
                <td style={{ textAlign: "right" }}>{bpsToPct(s.commissionBps)}</td>
                <td style={{textAlign:"right",whiteSpace:"nowrap"}}>
  <span style={{display:"inline-flex",gap:8,alignItems:"center",flexWrap:"nowrap"}}>
    <Link href={"/admin/sellers/"+s.id} className="btn btn-success">Ver</Link>
    <Link href={"/admin/sellers/"+s.id+"/edit"} className="btn btn-secondary">Editar</Link>
    <SellerDeleteButton id={s.id} />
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