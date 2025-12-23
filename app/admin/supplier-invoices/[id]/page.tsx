import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SupplierInvoiceEditor from "../SupplierInvoiceEditor";

export const dynamic = "force-dynamic";

export default async function SupplierInvoiceDetail({ params, searchParams }: { params: { id: string }, searchParams: Record<string,string|undefined> }) {
  const id = params.id;
  const invoice = await prisma.supplierInvoice.findUnique({
    where: { id },
    include: {
      order: { select: { id:true, code:true } },
      supplier: { select: { id:true, name:true } },
      items: { include: { product: { select: { id:true, name:true } } } },
    },
  });
  if (!invoice) return notFound();

  const backHref = searchparams?.id ? `/admin/supplier-invoices?orderId=${searchparams.id}` : "/admin/supplier-invoices";

  return (
    <main className="container" style={{ padding: 16 }}>
      <div className="toolbar" style={{ display:"flex", gap:12, alignItems:"center", flexWrap:"wrap" }}>
        <Link href={backHref} className="btn btn-secondary">â† Volver</Link>
        <h1 style={{ margin:0, fontSize:24, fontWeight:700 }}>Factura de Proveedor</h1>
      </div>

      <div style={{ marginTop:12, marginBottom:12 }}>
        <div>Orden: <b>{invoice.order?.code ?? invoice.orderId}</b></div>
        <div>Proveedor: <b>{invoice.supplier?.name ?? "-"}</b></div>
        <div>Tipo: <b>{invoice.type}</b></div>
      </div>

      {/* Editor */}
      <SupplierInvoiceEditor initial={invoice} />
    </main>
  );
}