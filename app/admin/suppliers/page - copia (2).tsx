import Link from "next/link";
import { prisma } from "@/lib/prisma";

// $X.XXX.XXX (sin dividir por 100)
const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n || 0);

// Bruto de una factura de proveedor (con IVA si corresponde)
function supplierInvoiceGross(iv: {
  kind: "PROD" | "SERVICE" | "JV";
  amountNet: number | null;
  vatPct: number | null;
  items: { qty: number; unitCostCents: number }[];
}) {
  const vat = iv.vatPct ?? 21;
  if (iv.kind === "PROD") {
    const net = iv.items.reduce(
      (a, it) => a + (Number(it.qty || 0) * Number(it.unitCostCents || 0)),
      0
    );
    const iva = Math.round(net * ((iv.kind === "JV" ? 0 : vat) / 100));
    return net + iva;
  } else {
    const net = Number(iv.amountNet || 0);
    const iva = Math.round(net * ((iv.kind === "JV" ? 0 : vat) / 100));
    return net + iva;
  }
}

export default async function SuppliersPage() {
  // Listado base de proveedores
  const suppliers = await prisma.supplier.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  // Para cada proveedor, totales globales:
  // - Facturas proveedor (bruto con IVA)
  // - Depósitos (SupplierPayment)
  // - Coinpay (sumatoria de todas sus órdenes)
  const rows = await Promise.all(
    suppliers.map(async (s) => {
      // 1) Facturas del proveedor
      const invoices = await prisma.supplierInvoice.findMany({
        where: { supplierId: s.id },
        select: {
          kind: true,
          amountNet: true,
          vatPct: true,
          items: { select: { qty: true, unitCostCents: true } },
        },
      });
      const invoiceTotal = invoices.reduce((acc, iv) => acc + supplierInvoiceGross(iv), 0);

      // 2) Depósitos
      const payments = await prisma.supplierPayment.findMany({
        where: { supplierId: s.id },
        select: { amount: true },
      });
      const depositsTotal = payments.reduce((a, p) => a + Number(p.amount || 0), 0);

      // 3) Coinpay (adelantos desde órdenes)
      const orders = await prisma.purchaseOrder.findMany({
        where: { supplierId: s.id },
        select: { coinpayAdvance: true },
      });
      const coinpayTotal = orders.reduce((a, o) => a + Number(o.coinpayAdvance || 0), 0);

      // 4) Saldo puede ser negativo
      const balance = invoiceTotal - depositsTotal - coinpayTotal;

      return {
        supplier: s,
        balance,
      };
    })
  );

  return (
    <main className="container" style={{ padding: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
        <Link href="/admin" className="btn btn-secondary">← Menú</Link>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Proveedores</h1>
        <div style={{ marginLeft: "auto" }}>
          <Link href="/admin/suppliers/new" className="btn btn-primary">+ Nuevo</Link>
        </div>
      </div>

      <div className="card" style={{ padding: 8 }}>
        <table className="table rt">
          <thead>
            <tr>
              <th>Proveedor</th>
              <th style={{ textAlign: "right" }}>Saldo</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.supplier.id}>
                <td data-th="Proveedor" style={{ fontWeight: 600 }}>{r.supplier.name}</td>
                <td data-th="Saldo" style={{ textAlign: "right" }}>
                  {money(r.balance)}
                </td>
                <td data-th="Acciones">
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <Link href={`/admin/suppliers/${r.supplier.id}`} className="btn btn-secondary">Detalle</Link>
                    <Link href={`/admin/suppliers/${r.supplier.id}/edit`} className="btn btn-secondary">Editar</Link>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={3} style={{ textAlign: "center", opacity: .7 }}>Sin proveedores</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
