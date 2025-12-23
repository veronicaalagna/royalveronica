import Link from "next/link";
import { prisma } from "@/lib/prisma";
import QuickDepositButton from "./QuickDepositButton";

function moneyCents(n: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" }).format((n || 0) / 100);
}

function grossFromInvoice(iv: { type: string; items: { qty: number | null; unitPrice: number | null }[] }) {
  const net = (iv.items || []).reduce(
    (a, it) => a + Math.round(Number(it.qty || 0) * Number(it.unitPrice || 0)),
    0
  );
  const iva = iv.type === "JV" ? 0 : Math.round((net * 21) / 100);
  return net + iva;
}

export default async function SupplierDetail({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;

  const supplier = await prisma.supplier.findUnique({
    where: { id },
    select: { id: true, name: true, cuit: true, bankName: true, bankAccount: true },
  });

  if (!supplier) {
    return (
      <main className="container">
        <div className="toolbar">
          <Link href="/admin/suppliers" className="btn btn-secondary">
            ← Volver
          </Link>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Proveedor no encontrado</h1>
        </div>
      </main>
    );
  }

  // Órdenes del proveedor (con cliente, fecha, modo de pago y coinpayAdvance)
  const orders = await prisma.purchaseOrder.findMany({
    where: { supplierId: id },
    select: {
      id: true,
      code: true,
      createdAt: true,
      paymentMode: true,
      coinpayAdvance: true,
      client: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Armar filas con: total facturas (IVA inc), coinpay (adelanto de la orden) y depósitos efectivos al proveedor
  const rows = await Promise.all(
    orders.map(async (o) => {
      // Total facturado (cliente) por la orden (con IVA 21% excepto JV)
      const invoices = await prisma.invoice.findMany({
        where: { orderId: o.id },
        select: { id: true, type: true, items: { select: { qty: true, unitPrice: true } } },
      });
      const invTotal = invoices.reduce((acc, iv) => acc + grossFromInvoice(iv), 0);

      // Adelanto CoinPay: viene de la misma orden (centavos)
      const coinpay = Math.max(0, Number(o.coinpayAdvance || 0));

      // Depósitos a proveedor para esta orden (centavos)
      const depAgg = await prisma.supplierPayment.aggregate({
        where: { supplierId: id, orderId: o.id },
        _sum: { amount: true },
      });
      const deposits = Number(depAgg._sum.amount || 0);

      const saldo = Math.max(0, invTotal - coinpay - deposits);

      return { o, invTotal, coinpay, deposits, saldo };
    })
  );

  return (
    <main className="container">
      <div className="toolbar">
        <Link href="/admin/suppliers" className="btn btn-secondary">
          ← Proveedores
        </Link>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>{supplier.name}</h1>
        <Link href={`/admin/suppliers/${supplier.id}/edit`} className="btn btn-secondary">
          Editar
        </Link>
      </div>

      <div className="card" style={{ padding: 12, marginTop: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 8 }}>
          <div>
            <strong>CUIT:</strong> {supplier.cuit ?? "-"}
          </div>
          <div>
            <strong>Banco:</strong> {supplier.bankName ?? "-"}
          </div>
          <div>
            <strong>Cuenta:</strong> {supplier.bankAccount ?? "-"}
          </div>
          <div></div>
        </div>
      </div>

      <div className="table-wrap card" style={{ marginTop: 12 }}>
        <table className="table rt">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Cliente</th>
              <th>Fecha</th>
              <th>Modo de pago</th>
              <th style={{ textAlign: "right" }}>Facturas</th>
              <th style={{ textAlign: "right" }}>CoinPay</th>
              <th style={{ textAlign: "right" }}>Depósitos</th>
              <th style={{ textAlign: "right" }}>Saldo</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.o.id}>
                <td data-th="Orden">{r.o.code ?? r.o.id.substring(0, 8)}</td>
                <td data-th="Cliente">{r.o.client?.fullName ?? "-"}</td>
                <td data-th="Fecha">{new Date(r.o.createdAt).toLocaleDateString("es-AR")}</td>
                <td data-th="Modo de pago">{r.o.paymentMode ?? "-"}</td>
                <td data-th="Facturas" style={{ textAlign: "right" }}>
                  {moneyCents(r.invTotal)}
                </td>
                <td data-th="CoinPay" style={{ textAlign: "right" }}>
                  {moneyCents(r.coinpay)}
                </td>
                <td data-th="Depósitos" style={{ textAlign: "right" }}>
                  {moneyCents(r.deposits)}
                </td>
                <td data-th="Saldo" style={{ textAlign: "right" }}>
                  <strong>{moneyCents(r.saldo)}</strong>
                </td>
                <td data-th="Acciones">
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link href={`/admin/suppliers/${id}/orders/${r.o.id}/invoices`} className="btn btn-secondary">
                      Facturar
                    </Link>
                    <QuickDepositButton supplierId={id} orderId={r.o.id} />
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={9} style={{ textAlign: "center", opacity: 0.7 }}>
                  Sin órdenes
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
