import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function money(n:number){ return new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(n||0); }

export default async function SupplierInvoicesPage({ searchParams }:{ searchParams: Record<string,string|undefined> }) {
  const orderId = searchparams?.id as string | undefined;

  const invoices = await prisma.supplierInvoice.findMany({
    where: { orderId: orderId || undefined },
    orderBy: { createdAt: "desc" },
    include: {
      order: { select: { id:true, code:true } },
      supplier: { select: { id:true, name:true } },
    }
  });

  return (
    <main className="container" style={{ padding: 16 }}>
      <div className="toolbar" style={{ display:"flex", gap:12, alignItems:"center", flexWrap:"wrap" }}>
        <Link href="/admin" className="btn btn-secondary">â† MenÃº</Link>
        <h1 style={{ margin:0, fontSize:24, fontWeight:700 }}>Facturas de Proveedor</h1>
        {orderId ? (
          <div style={{ display:"flex", gap:8 }}>
            <Link href={`/admin/supplier-invoices/new?orderId=${orderId}&type=PRODUCTS`} className="btn btn-primary">+ Productos</Link>
            <Link href={`/admin/supplier-invoices/new?orderId=${orderId}&type=SERVICES`} className="btn btn-primary">+ Servicios</Link>
            <Link href={`/admin/supplier-invoices/new?orderId=${orderId}&type=JV`} className="btn btn-primary">+ JV</Link>
          </div>
        ) : null}
      </div>

      <div className="table-wrap card" style={{ marginTop: 12 }}>
        <table className="table rt">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Orden</th>
              <th>Proveedor</th>
              <th>Tipo</th>
              <th>Factura NÂº</th>
              <th style={{ textAlign:"right" }}>Subtotal</th>
              <th style={{ textAlign:"right" }}>IVA</th>
              <th style={{ textAlign:"right" }}>Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map(inv=>(
              <tr key={inv.id}>
                <td data-th="Fecha">{new Date(inv.issueDate).toLocaleDateString()}</td>
                <td data-th="Orden">{inv.order?.code ?? inv.orderId}</td>
                <td data-th="Proveedor">{inv.supplier?.name ?? "-"}</td>
                <td data-th="Tipo">{inv.type}</td>
                <td data-th="Factura NÂº">{inv.number ?? "-"}</td>
                <td data-th="Subtotal" style={{ textAlign:"right" }}>{money(inv.subtotal)}</td>
                <td data-th="IVA" style={{ textAlign:"right" }}>{money(inv.vatAmount)}</td>
                <td data-th="Total" style={{ textAlign:"right" }}>{money(inv.total)}</td>
                <td data-th="Acciones">
                  <Link className="btn btn-success" href={`/admin/supplier-invoices/${inv.id}`}>Ver / Editar</Link>
                </td>
              </tr>
            ))}
            {invoices.length===0 && (
              <tr><td colSpan={9} style={{ opacity:0.7, padding:12 }}>Sin facturas</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}