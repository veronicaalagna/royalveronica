"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

function money(n: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Number(n || 0));
}

export default function SellerPanel({
  sellerId,
  orders,
  payments,
}: {
  sellerId: string;
  orders: any[];
  payments: any[];
}) {
  const router = useRouter();

  const [orderId, setOrderId] = useState<string>(orders?.[0]?.orderId ?? "");
  const current = useMemo(
    () => orders?.find((o: any) => String(o.orderId) === String(orderId)),
    [orders, orderId]
  );

  const [amount, setAmount] = useState<string>(
    current ? String(current.outstanding || 0) : ""
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>("");

  function onSelectOrder(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value;
    setOrderId(val);
    const sel = orders?.find((o: any) => String(o.orderId) === String(val));
    setAmount(sel ? String(sel.outstanding || 0) : "");
  }

  async function savePayment(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!orderId) {
      setError("Elegí una orden");
      return;
    }

    const amt = Math.round(Number(amount || 0));
    if (!(amt > 0)) {
      setError("Importe inválido");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/sellers/${sellerId}/commission-payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, amount: amt }),
      });
      if (!res.ok) throw new Error(await res.text());
      setAmount("");
      router.refresh();
    } catch (err: any) {
      setError(String(err?.message || "Error guardando pago"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <label>Orden:</label>
        <select value={orderId} onChange={onSelectOrder}>
          <option value="">-- seleccionar --</option>
          {orders?.map((o: any) => {
            const code =
              o.orderCode ?? o.order?.code ?? o.orderId ?? o.id ?? "-";
            return (
              <option key={code} value={o.orderId ?? o.id}>
                {code} — saldo {money(o.outstanding || 0)}
              </option>
            );
          })}
        </select>

        {current && (
          <>
            <span style={{ opacity: 0.8 }}>
              Saldo: {money(current.outstanding ?? 0)}
            </span>
            <Link
              href={`/admin/orders/${
                current.orderCode ?? current.order?.code ?? current.orderId
              }`}
              className="btn btn-secondary"
            >
              Ver{" "}
              {current.orderCode ??
                current.order?.code ??
                current.orderId ??
                ""}
            </Link>
          </>
        )}
      </div>

      <form
        onSubmit={savePayment}
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <label>Importe a pagar</label>
        <input
          type="number"
          min={1}
          step={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          style={{ width: 120 }}
        />
        <button className="btn btn-primary" disabled={busy || !orderId}>
          {busy ? "Guardando..." : "Registrar pago"}
        </button>
        {error && <span style={{ color: "crimson" }}>{error}</span>}
      </form>

      {Array.isArray(payments) && payments.length > 0 && (
        <div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Pagos</div>
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th style={{ textAlign: "right" }}>Importe</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p: any) => (
                <tr key={p.id}>
                  <td>
                    {new Date(p.createdAt || p.date || Date.now()).toLocaleDateString(
                      "es-AR"
                    )}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {money(p.amount || 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
