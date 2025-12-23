import Link from "next/link";
import prisma from "@/lib/prisma";
import ClientEditInline from "./ClientEditInline";
import PaymentPanel from "./PaymentPanel";
import VisitsPanel from "./VisitsPanel"; // 👈 import directo (Client Component)

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n || 0);

const mode = (m: string | null) =>
  (
    {
      CASH: "Efectivo",
      CARD: "Tarjeta",
      OWN_FIN: "Financiación propia",
      BANK_FIN: "Financiado por banco",
    } as Record<string, string>
  )[m ?? ""] ?? "-";

export default async function ClientDetail({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const { id } = params;
  const isEdit = searchParams?.["edit"] === "1";

  // ===== Cliente =====
  const client = await prisma.client.findUnique({
    where: { id },
  });

  if (!client) {
    return (
      <main className="container" style={{ padding: 16 }}>
        <Link href="/admin/clients" className="btn btn-secondary">
          ← Volver
        </Link>
        <h1>Cliente no encontrado</h1>
      </main>
    );
  }

  // ===== Órdenes del cliente =====
  const orders = await prisma.purchaseOrder.findMany({
    where: { clientId: id },
    orderBy: { createdAt: "desc" },
    include: {
      items: { include: { product: true } },
      financingPlan: true,
      payments: true,
    },
  });

  const rows = orders.map((o) => {
    const subtotal = o.items.reduce((a, it) => a + it.qty * it.unitPrice, 0);
    const base = Math.max(
      0,
      subtotal - o.discount - o.downPayment - o.coinpayAdvance
    );
    const paid = (o.payments || []).reduce((a, p) => a + p.amount, 0);
    const outstanding = Math.max(0, base - paid);
    return {
      id: o.id,
      code: o.code,
      createdAt: o.createdAt,
      paymentMode: (o.paymentMode as string) || null,
      plan: o.financingPlan
        ? {
            id: o.financingPlan.id,
            installments: o.financingPlan.installments,
            interestBps: o.financingPlan.interestBps,
          }
        : null,
      amounts: {
        subtotal,
        discount: o.discount,
        down: o.downPayment,
        coinpay: o.coinpayAdvance,
        base,
        paid,
        outstanding,
      },
      items: o.items.map((it) => ({
        id: it.id,
        name: it.product?.name ?? "(Producto)",
        qty: it.qty,
        unitPrice: it.unitPrice,
      })),
      payments: o.payments.map((p) => ({
        id: p.id,
        amount: p.amount,
        note: p.note,
        createdAt: p.createdAt,
      })),
    };
  });

  return (
    <main
      style={{
        padding: 16,
        maxWidth: 1100,
        margin: "0 auto",
        display: "grid",
        gap: 12,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <Link href="/admin/clients" className="btn btn-secondary">
          ← Volver
        </Link>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
          Cliente {client.fullName || "(sin nombre)"}
        </h1>
        {!isEdit && (
          <Link
            href={`/admin/clients/${client.id}?edit=1`}
            className="btn btn-secondary"
          >
            Editar
          </Link>
        )}
      </div>

      {/* Edición inline del cliente */}
      {isEdit && (
        <ClientEditInline
          id={client.id}
          initial={{
            fullName: client.fullName || "",
            phone: client.phone || "",
            email: client.email || "",
            documentNo: client.documentNo || "",
          }}
        />
      )}

      {/* Seguimiento / Visitas (Client Component) */}
      <section className="card" style={{ padding: 12 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>
          Seguimiento / Visitas
        </h2>
        {/* Importar un Client Component en un Server Component es válido.
            No usamos dynamic() para evitar el error de build. */}
        <VisitsPanel clientId={client.id} clientName={client.fullName || ""} />
      </section>

      {/* Órdenes */}
      {rows.length === 0 && (
        <div className="card" style={{ padding: 16 }}>
          Sin órdenes aún.
        </div>
      )}

      {rows.map((o) => (
        <section
          key={o.id}
          className="card"
          style={{ padding: 12, display: "grid", gap: 10 }}
        >
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              alignItems: "baseline",
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
              Orden {o.code}
            </h2>
            <span style={{ opacity: 0.8 }}>
              {new Date(o.createdAt).toLocaleString("es-AR")}
            </span>
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <div>
              <strong>Modo:</strong> {mode(o.paymentMode)}
              {(o.paymentMode === "CARD" || o.paymentMode === "BANK_FIN") &&
                " (cobrado por banco/empresa)"}
            </div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              <div>
                Subtotal: <strong>{money(o.amounts.subtotal)}</strong>
              </div>
              <div>
                Descuento: <strong>{money(o.amounts.discount)}</strong>
              </div>
              <div>
                Anticipo: <strong>{money(o.amounts.down)}</strong>
              </div>
              <div>
                Coinpay: <strong>{money(o.amounts.coinpay)}</strong>
              </div>
              <div>
                Base: <strong>{money(o.amounts.base)}</strong>
              </div>
              <div>
                Pagado: <strong>{money(o.amounts.paid)}</strong>
              </div>
              <div>
                Pendiente: <strong>{money(o.amounts.outstanding)}</strong>
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table rt">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Cant</th>
                  <th>Unit</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {o.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.name}</td>
                    <td>{it.qty}</td>
                    <td>{money(it.unitPrice)}</td>
                    <td>{money(it.unitPrice * it.qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaymentPanel
            orderId={o.id}
            paymentMode={o.paymentMode as any}
            financingPlanId={o.plan?.id || null}
            base={o.amounts.base}
            paid={o.amounts.paid}
            outstanding={o.amounts.outstanding}
          />
        </section>
      ))}
    </main>
  );
}
