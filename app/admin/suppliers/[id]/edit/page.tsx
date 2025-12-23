import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SupplierEditForm from "./SupplierEditForm";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: { id: string } }) {
  // Next 15: evitar el warning de "params debe ser awaited"
  const id = (await Promise.resolve(params)).id;

  const supplier = await prisma.supplier.findUnique({
    where: { id },
    select: { id: true, name: true, cuit: true, phone: true, email: true }
  });

  if (!supplier) return notFound();

  return (
    <main className="container">
      <div className="toolbar">
        <Link href="/admin/suppliers" className="btn btn-secondary">← Volver</Link>
        <h1 style={{fontSize:24, fontWeight:700, margin:0}}>Editar proveedor</h1>
        <span />
      </div>

      <div className="card" style={{padding:16, marginTop:12}}>
        <SupplierEditForm initial={supplier} />
      </div>
    </main>
  );
}