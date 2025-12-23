"use client";

import { useEffect, useMemo, useState } from "react";

type Payment = {
  id: string;
  amount: number; // en centavos
  note?: string | null;
  createdAt?: string;
};

type Calc = {
  orderTotal: number; // total de la orden en centavos
  paidTotal: number; // total pagado (suma de payments) en centavos
  outstanding: number; // saldo pendiente en centavos
};

type Props = {
  orderId: string;
};

export default function OrderPaymentsPanel({ orderId }: Props) {
  const [loading, setLoading] = useState(true);
  const [calc, setCalc] = useState<Calc | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [monto, setMonto] = useState<string>("");
  const [nota, setNota] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const saldo = useMemo(() => Number(calc?.outstanding || 0), [calc]);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      // cálculo de financiación / saldo
      const r1 = await fetch(`/api/financing/calc?orderId=${orderId}&graceDays=30`, { cache: "no-store" });
      const j1 = await r1.json().catch(() => null);

      // lista de pagos de la orden
      const r2 = await fetch(`/api/orders/${orderId}/payments`, { cache: "no-store" });
      const j2 = await r2.json().catch(() => []);

      setCalc({
        orderTotal: Number(j1?.orderTotal || 0),
        paidTotal: Number(j1?.paidTotal || 0),
        outstanding: Number(j1?.outstanding || 0),
      });

      setPayments(
        Array.isArray(j2)
          ? j2.map((p: any) => ({
              id: String(p.id),
              amount: Number(p.amount || 0),
              note: p.note ?? null,
              createdAt: p.createdAt,
            }))
          : []
      );
    } catch (e: any) {
      setError(e?.message || "No se pudieron cargar los pagos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  async function agregarPago() {
    if (busy) return;
    const cents = Math.round(Number(monto || 0));
    if (!Number.isFinite(cents) || cents <= 0) {
      alert("Importe inválido.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/orders/${orderId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: cents, note: nota || "" }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || "No se pudo registrar el pago.");
      }
      setMonto("");
      setNota("");
      await loadAll();
    } catch (e: any) {
      setError(e?.message || "Error al agregar el pago.");
    } finally {
      setBusy(false);
    }
  }

  async function borrarPago(id: string) {
    if (!confirm("¿Eliminar este pago?")) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/order-payments/${id}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || "No se pudo eliminar el pago.");
      }
      await loadAll();
    } catch (e: any) {
      setError(e?.message || "Error al eliminar el pago.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelarSaldo() {
    if (saldo <= 0) return;
    if (!confirm(`¿Confirmás cancelar la deuda pendiente de $ ${(saldo / 100).toFixed(2)}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/orders/${orderId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: saldo, note: "Cancelación de saldo" }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || "No se pudo cancelar el saldo.");
      }
      await loadAll();
    } catch (e: any) {
      setError(e?.message || "Error al cancelar el saldo.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="card" style={{ padding: 12 }}>Cargando pagos...</div>;
  }

  return (
    <div className="card" style={{ padding: 12, display: "grid", gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 18 }}>Pagos del cliente</h3>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card" style={{ padding: 8, display: "grid", gap: 6 }}>
        <div>Total orden: $ {(Number(calc?.orderTotal || 0) / 100).toFixed(2)}</div>
        <div>Total pagado: $ {(Number(calc?.paidTotal || 0) / 100).toFixed(2)}</div>
        <div>Saldo: $ {(saldo / 100).toFixed(2)}</div>
        <div>
          <button className="btn btn-secondary" disabled={busy || saldo <= 0} onClick={cancelarSaldo}>
            Cancelar saldo
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 8 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Importe</th>
              <th>Nota</th>
              <th style={{ width: 80 }}></th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>{p.createdAt ? new Date(p.createdAt).toLocaleString() : "-"}</td>
                <td>$ {(Number(p.amount || 0) / 100).toFixed(2)}</td>
                <td>{p.note || "-"}</td>
                <td>
                  <button className="btn btn-danger" onClick={() => borrarPago(p.id)} disabled={busy}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr>
                <td colSpan={4} style={{ textAlign: "center", opacity: 0.7 }}>
                  Sin pagos registrados
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ padding: 8, display: "grid", gap: 8 }}>
        <h4 style={{ margin: 0 }}>Agregar pago</h4>
        <div style={{ display: "grid", gridTemplateColumns: "160px 1fr 140px", gap: 8 }}>
          <label>
            Importe (centavos)
            <input
              type="number"
              step="1"
              min="1"
              placeholder="ej: 100000 = $1000"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
            />
          </label>
          <label>
            Nota
            <input
              type="text"
              placeholder="opcional"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </label>
          <div style={{ display: "flex", alignItems: "end" }}>
            <button className="btn btn-primary" onClick={agregarPago} disabled={busy}>
              {busy ? "Guardando..." : "Guardar pago"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
