"use client";
import * as React from "react";

type Payment = {
  id: string;
  amount: number;
  note?: string | null;
  createdAt: string;
};

type Summary = {
  total: number;
  paid: number;
  pending: number;
  itemsTotal?: number;
  discount?: number;
  downPayment?: number;
  coinpayAdvance?: number;
};

function fmt(n: number) {
  if (Number.isNaN(n)) return "-";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n);
}

export default function OrderPaymentsPanel(props: {
  orderId: string;
  orderCode?: string;
  paymentMode?: string;
}) {
  const { orderId, orderCode, paymentMode } = props;

  const isBankish =
    (paymentMode as string) === "CARD" || (paymentMode as string) === "BANK_FIN";

  const [payments, setPayments] = React.useState<Payment[]>([]);
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  const [amount, setAmount] = React.useState<string>("");
  const [note, setNote] = React.useState<string>("");

  const load = React.useCallback(async () => {
    try {
      setErr(null);
      setLoading(true);

      // 1) Resumen de financiación (si el endpoint existe)
      let sum: Summary | null = null;
      try {
        const q = new URLSearchParams({ orderId });
        if (paymentMode) q.set("mode", paymentMode);
        const r = await fetch(`/api/financing/calc?${q.toString()}`, {
          cache: "no-store",
        });
        if (r.ok) {
          const j = await r.json();
          sum = {
            total: Number(j?.total ?? j?.grandTotal ?? j?.amount ?? 0),
            paid: Number(j?.paid ?? j?.paymentsTotal ?? 0),
            pending: Number(j?.pending ?? j?.balance ?? 0),
            itemsTotal: Number(j?.itemsTotal ?? j?.subtotal ?? 0),
            discount: Number(j?.discount ?? 0),
            downPayment: Number(j?.downPayment ?? 0),
            coinpayAdvance: Number(j?.coinpayAdvance ?? j?.coinpay ?? 0),
          };
        }
      } catch {
        // endpoint opcional
      }

      // 2) Pagos de la orden (para CASH/OWN_FIN)
      let list: Payment[] = [];
      try {
        const r = await fetch(`/api/orders/${orderId}/payments`, {
          cache: "no-store",
        });
        if (r.ok) {
          const j = await r.json();
          if (Array.isArray(j)) {
            list = j.map((p: any) => ({
              id: String(p.id),
              amount: Number(p.amount ?? p.value ?? 0),
              note: p.note ?? p.memo ?? null,
              createdAt: p.createdAt ?? p.date ?? new Date().toISOString(),
            }));
          }
        }
      } catch {
        // endpoint opcional
      }

      setSummary(sum);
      setPayments(list);
    } catch (e: any) {
      setErr(e?.message || "Error cargando pagos");
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [orderId, paymentMode]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function addPayment() {
    if (isBankish) {
      alert(
        "Para órdenes con Tarjeta / Financiación Empresa no se registran pagos aquí.\n" +
          "Usá Cuentas a Cobrar (Bancos/Empresas)."
      );
      return;
    }

    const cents = Math.round(Number(amount || 0));
    if (!cents || cents <= 0) {
      alert("Ingresá un monto válido");
      return;
    }
    try {
      setBusy(true);
      setErr(null);

      // Intento 1: endpoint anidado por orden
      let ok = false;
      try {
        const r = await fetch(`/api/orders/${orderId}/payments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: cents, note }),
        });
        ok = r.ok;
      } catch {
        ok = false;
      }

      // Intento 2: endpoint plano con orderId
      if (!ok) {
        const r2 = await fetch(`/api/order-payments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, amount: cents, note }),
        });
        if (!r2.ok) {
          const j = await r2.json().catch(() => ({}));
          throw new Error(j?.error || "No se pudo registrar el pago");
        }
      }

      setAmount("");
      setNote("");
      await load();
    } catch (e: any) {
      setErr(e?.message || "No se pudo registrar el pago");
    } finally {
      setBusy(false);
    }
  }

  async function delPayment(id: string) {
    if (isBankish) {
      alert(
        "Para órdenes con Tarjeta / Financiación Empresa no se gestionan pagos aquí."
      );
      return;
    }
    if (!confirm("¿Eliminar el pago?")) return;
    try {
      setBusy(true);
      setErr(null);
      const r = await fetch(`/api/order-payments/${id}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || "No se pudo eliminar el pago");
      }
      await load();
    } catch (e: any) {
      setErr(e?.message || "No se pudo eliminar el pago");
    } finally {
      setBusy(false);
    }
  }

  // Estilos mínimos
  const bannerStyle: React.CSSProperties = {
    padding: 10,
    borderRadius: 8,
    background: "#1e293b",
    color: "#e2e8f0",
    border: "1px solid #334155",
    marginBottom: 10,
    fontSize: 14,
  };

  return (
    <div className="card" style={{ padding: 12 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: 8,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 16 }}>
          Pagos de la orden {orderCode ?? ""}
        </div>
        {summary && (
          <div style={{ display: "flex", gap: 16, fontSize: 14 }}>
            <span>
              Total: <b>{fmt(summary.total)}</b>
            </span>
            <span>
              Pagado: <b>{fmt(summary.paid)}</b>
            </span>
            <span>
              Pendiente: <b>{fmt(summary.pending)}</b>
            </span>
          </div>
        )}
      </div>

      {isBankish && (
        <div style={bannerStyle}>
          <b>Importante:</b> esta orden es{" "}
          <code>{paymentMode === "CARD" ? "Tarjeta" : "Financiación Empresa"}</code>.
          Los cobros no se registran aquí; se gestionan en{" "}
          <i>Cuentas a Cobrar (Bancos/Empresas)</i>. Este panel queda sólo de
          lectura.
        </div>
      )}

      {err && (
        <div className="alert alert-error" style={{ marginBottom: 10 }}>
          {err}
        </div>
      )}

      {loading ? (
        <div>Cargando...</div>
      ) : (
        <>
          <div
            className="card"
            style={{ overflowX: "auto", marginBottom: 12 }}
          >
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Monto</th>
                  <th>Nota</th>
                  <th style={{ width: 120 }}></th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ opacity: 0.7 }}>
                      No hay pagos registrados.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id}>
                      <td>{new Date(p.createdAt).toLocaleString()}</td>
                      <td>{fmt(Number(p.amount || 0))}</td>
                      <td>{p.note || "-"}</td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="btn btn-danger"
                          onClick={() => delPayment(p.id)}
                          disabled={busy || isBankish}
                          title={
                            isBankish
                              ? "Bloqueado para Tarjeta / Financiación Empresa"
                              : "Eliminar pago"
                          }
                          style={isBankish ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div
            className="card"
            style={{
              padding: 12,
              display: "grid",
              gap: 8,
              gridTemplateColumns: "200px 1fr 140px",
              opacity: isBankish ? 0.5 : 1,
            }}
            aria-disabled={isBankish}
          >
            <input
              type="number"
              inputMode="numeric"
              placeholder="Monto"
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={busy || isBankish}
            />
            <input
              type="text"
              placeholder="Nota (opcional)"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={busy || isBankish}
            />
            <button
              className="btn btn-primary"
              onClick={addPayment}
              disabled={busy || isBankish}
              title={
                isBankish
                  ? "Bloqueado para Tarjeta / Financiación Empresa"
                  : "Agregar pago"
              }
            >
              + Agregar pago
            </button>
          </div>
        </>
      )}
    </div>
  );
}
