import Link from "next/link";
import { prisma } from "@/lib/prisma";

// Calcular total facturado de un conjunto de facturas (según items netos + IVA 21% para PRODUCTS/SERVICES; JV sin IVA)
function invoiceGrossTotal(invoices: Array<{ type: string; items: Array<{ qty: number|null; unitPrice: number|null }> }>) {
  return invoices.reduce((acc, iv) => {
    const net = (iv.items || []).reduce((a, it) => a + Math.round(Number(it.qty||0) * Number(it.unitPrice||0)), 0);
    const iva = (iv.type === "JV") ? 0 : Math.round(net * 21 / 100);
    return acc + net + iva;
  }, 0);
}

export default async function SuppliersPage() {
  // Traer proveedores con datos básicos visibles
  const suppliers = await prisma.supplier.findMany({
    select: { id: true, name: true, cuit: true, bankName: true, bankAccount: true }
  });

  // Para cada proveedor, obtener sus órdenes e invoices y calcular el total facturado
  const rows = await Promise.all(
    suppliers.map(async (s) => {
      const orders = await prisma.purchaseOrder.findMany({
        where: { supplierId: s.id },
        select: { id: true }
      });
      const orderIds = orders.map(o => o.id);
      let invoiceTotal = 0;

      if (orderIds.length) {
        const invoices = await prisma.invoice.findMany({
          where: { orderId: { in: orderIds } },
          select: {
            type: true,
            items: { select: { qty: true, unitPrice: true } }
          }
        });
        invoiceTotal = invoiceGrossTotal(invoices);
      }

      // Saldo por ahora = total facturado (luego se restarán depósitos/coinpay si me pasás el modelo exacto)
      const balance = invoiceTotal;

      return { supplier: s, invoiceTotal, balance };
    })
  );

  return (
    <main className="container">
      <div className="toolbar">
        <Link href="/admin" className="btn btn-secondary">← Menu</Link>
        <h1 style={{fontSize:24, fontWeight:700, margin:0}}>Proveedores</h1>
        <Link href="/admin/suppliers/new" className="btn btn-primary">+ Nuevo</Link>
      </div>

      <div className="table-wrap card" style={{marginTop:12}}>
        <table className="table rt">
          <thead>
            <tr>
              <th>Proveedor</th>
              <th>CUIT</th>
              <th>Banco</th>
              <th>Cuenta</th>
              <th style={{textAlign:"right"}}>Facturado</th>
              <th style={{textAlign:"right"}}>Saldo</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.supplier.id}>
                <td data-th="Proveedor">
                  <Link href={`/admin/suppliers/${r.supplier.id}`} className="btn btn-link">
                    {r.supplier.name}
                  </Link>
                </td>
                <td data-th="CUIT">{r.supplier.cuit ?? "-"}</td>
                <td data-th="Banco">{r.supplier.bankName ?? "-"}</td>
                <td data-th="Cuenta">{r.supplier.bankAccount ?? "-"}</td>
                <td data-th="Facturado" style={{textAlign:"right"}}>
                  {new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(r.invoiceTotal/100)}
                </td>
                <td data-th="Saldo" style={{textAlign:"right"}}>
                  <strong>{new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(r.balance/100)}</strong>
                </td>
                <td data-th="Acciones">
                  <div className="row-actions" style={{display:"flex", gap:8, flexWrap:"wrap"}}>
                    <Link href={`/admin/suppliers/${r.supplier.id}`} className="btn btn-secondary">Detalle</Link>
                    <Link href={`/admin/suppliers/${r.supplier.id}/edit`} className="btn btn-secondary">Editar</Link>
                    {/* Mantené tu botón de borrar si ya lo tenías importado */}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} style={{textAlign:"center", opacity:0.7}}>Sin proveedores</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}