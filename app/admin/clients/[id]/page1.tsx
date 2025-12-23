export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import prisma from "@/lib/prisma";
import ClientEditInline from "./ClientEditInline";
import PaymentPanel from "./PaymentPanel";
import VisitsPanel from "./VisitsPanel";

type Params = { params: { id: string } };

const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

async function getClientSafe(id: string) {
  if (!id) return null;
  try {
    return await prisma.client.findUnique({
      where: { id },
      // NO usamos "select" para no olvidarnos de fullName — así vienen todos los campos del cliente
      include: {
        orders: {
          select: {
            id: true,
            code: true,
            createdAt: true,
            paymentMode: true,
            discount: true,
            downPayment: true,
            coinpayAdvance: true,
            items: { select: { qty: true, unitPrice: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
        // si ya agregaste visitas en Prisma, las podés mostrar
        // visits: { orderBy: { visitedAt: "desc" }, take: 20 },
      },
    });
  } catch {
    // si Prisma falla, devolvemos null y la UI muestra un mensaje en vez de romper
    return null;
  }
}

export default async function ClientDetailPage({ params }: Params) {
  const id = params?.id || "";
  const client = await getClientSafe(id);

  // Estado: sin cliente (id inválido o no encontrado)
  if (!client) {
    return (
      <main style={{ padding: 16, background: "#0f172a", minHeight: "100vh", color: "#e2e8f0" }}>
        <div
          style={{
            background: "#1f2937",
            color: "#fecaca",
            border: "1px solid #7f1d1d",
            padding: 10,
            borderRadius: 8,
            marginBottom: 12,
          }}
        >
          Cliente no encontrado o no se pudo cargar.
        </div>
        <Link
          href="/admin/clients"
          style={{
            background: "#334155",
            color: "#e2e8f0",
            padding: "8px 12px",
            borderRadius: 8,
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          ← Volver a clientes
        </Link>
      </main>
    );
  }

  const page: React.CSSProperties = {
    padding: 16,
    background: "#0f172a",
    minHeight: "100vh",
    color: "#e2e8f0",
  };
  const card: React.CSSProperties = {
    background: "#0b1220",
    border: "1px solid #334155",
    borderRadius: 12,
    padding: 12,
    display: "grid",
    gap: 8,
  };
  const row: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  };
  const subrow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    fontSize: 14,
  };

  // Seguridad extra (aunque arriba ya chequeamos client)
  const fullName = client.fullName || "Cliente";

  return (
    <main style={page}>
      {/* Header */}
      <div style={{ ...row, marginBottom: 12 }}>
        <Link
          href="/admin/clients"
          style={{
            background: "#334155",
            color: "#e2e8f0",
            padding: "8px 12px",
            borderRadius: 8,
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          ← Clientes
        </Link>

        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>
          {fullName}
        </h1>

        <div />
      </div>

      {/* Datos del cliente */}
      <section style={{ ...card, marginBottom: 12 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Datos</div>
        <div style={{ display: "grid", gap: 4 }}>
          <div>Teléfono: <strong>{client.phone ?? "—"}</strong></div>
          <div>Documento: <strong>{client.documentNo ?? "—"}</strong></div>
          <div>Email: <strong>{client.email ?? "—"}</strong></div>
          <div>Dirección: <strong>{client.address ?? "—"}</strong></div>
        </div>
      </section>

      {/* Editor inline (client-side) */}
      <section style={{ ...card, marginBottom: 12 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Editar cliente</div>
        <ClientEditInline clientId={client.id} initialClient={client} />
      </section>

      {/* Pagos / Cuenta corriente (client-side) */}
      <section style={{ ...card, marginBottom: 12 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Pagos / Cuenta Corriente</div>
        <PaymentPanel clientId={client.id} />
      </section>

      {/* Visitas (client-side) */}
      <section style={{ ...card, marginBottom: 12 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Visitas</div>
        <VisitsPanel clientId={client.id} />
      </section>

      {/* Órdenes recientes */}
      <section style={card}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Órdenes recientes</div>
        {client.orders?.length ? (
          <div style={{ display: "grid", gap: 6 }}>
            {client.orders.map((o) => {
              const subtotal = (o.items || []).reduce(
                (acc, it) => acc + Number(it.unitPrice || 0) * Number(it.qty || 0),
                0
              );
              return (
                <div
                  key={o.id}
                  style={{
                    background: "#0b1220",
                    border: "1px solid #1f2937",
                    borderRadius: 8,
                    padding: 8,
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <div style={row}>
                    <div style={{ fontWeight: 700 }}>
                      Orden <span style={{ opacity: 0.8 }}>{o.code}</span>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: "#1f2937",
                      }}
                    >
                      {o.paymentMode || "—"}
                    </div>
                  </div>
                  <div style={subrow}>
                    <span>Subtotal</span>
                    <strong>{money(subtotal)}</strong>
                  </div>
                  <div style={subrow}>
                    <span>Descuento</span>
                    <strong>{money(Number(o.discount || 0))}</strong>
                  </div>
                  <div style={subrow}>
                    <span>Anticipo</span>
                    <strong>{money(Number(o.downPayment || 0))}</strong>
                  </div>
                  <div style={subrow}>
                    <span>Coinpay</span>
                    <strong>{money(Number(o.coinpayAdvance || 0))}</strong>
                  </div>
                  <div>
                    <Link
                      href={`/admin/orders/${o.id}`}
                      style={{
                        background: "#2563eb",
                        color: "#fff",
                        padding: "6px 10px",
                        borderRadius: 8,
                        textDecoration: "none",
                        fontSize: 13,
                        display: "inline-block",
                      }}
                    >
                      Ver orden
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ color: "#94a3b8" }}>Sin órdenes.</div>
        )}
      </section>
    </main>
  );
}
