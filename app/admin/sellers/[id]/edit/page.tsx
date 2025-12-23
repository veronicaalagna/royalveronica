import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SellerEditForm from "./SellerEditForm";

export const dynamic = "force-dynamic";

export default async function SellerEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const seller = await prisma.seller.findUnique({
    where: { id },
    select: { id: true, fullName: true, phone: true, email: true, commissionBps: true }
  });
  if (!seller) return <div style={{ padding: 16 }}>Vendedor no encontrado.</div>;

  return (
    <main style={{ padding: 16, maxWidth: 800, margin: "0 auto" }}>
      <div style={{ marginBottom: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link href="/admin/sellers" className="btn btn-secondary">← Volver</Link>
        <Link href={`/admin/sellers/${seller.id}`} className="btn btn-secondary">Ver vendedor</Link>
      </div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>Editar vendedor</h1>
      <SellerEditForm initial={seller} />
    </main>
  );
}