"use client";

import { useEffect, useMemo, useState } from "react";

type Installment = { no?: number; n?: number; dueDate?: string; date?: string; amount?: number };
type Payment     = { id: string; amount: number; createdAt?: string; paidAt?: string; note?: string };

function fmtARS(cents: number) {
  const v = Number(cents || 0) / 100;
  return v.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function OrderPaymentsPanel({
  orderId,
  orderCode,
  paymentMode,
}: {
  orderId: string;
  orderCode: string;
  paymentMode: string;
}) {
  const [schedule, setSchedule] = useState<Installment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading,   setLoading] = useState(false);
  const [busy,      setBusy]    = useState(false);
  const [payAmount, setPayAmount] = useState<string>("");

  async function loadAll() {
    setLoading(true);
    try {
      // cronograma (usa tu endpoint existente)
      const r1 = await fetch(\/api/financing/calc?orderId=\&mode=\&graceDays=30\, { cache: "no-store" });
      const d1 = r1.ok ? await r1.json() : null;
      const rows: Installment[] =
        (d1?.installments)
        || (d1?.schedule)
        || (d1?.rows)
        || [];
      setSchedule(rows);

      // pagos
      const r2 = await fetch(\/api/orders/\/payments\, { cache: "no-store" });
      const d2 = r2.ok ? await r2.json() : null;
      setPayments(Array.isArray(d2) ? d2 : (Array.isArray(d2?.payments) ? d2.payments : []));
    } catch {}
    finally { setLoading(false); }
  }

  useEffect(() => { loadAll(); }, [orderId, paymentMode]);

  const totalPlan  = useMemo(() => (schedule || []).reduce((a, it) => a + Number(it.amount || 0), 0), [schedule]);
  const totalPagos = useMemo(() => (payments || []).reduce((a, p)   => a + Number(p.amount || 0), 0), [payments]);
  const saldo      = Math.max(totalPlan - totalPagos, 0);

  async function registrarPago(montoCents: number, nota?: string) {
    if (!montoCents || montoCents <= 0) return;
    setBusy(true);
    try {
      const resp = await fetch(\/api/orders/\/payments\, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: montoCents, note: nota || "" })
      });
      if (!resp.ok) {
        const t = await resp.text();
        alert("No se pudo registrar el pago: " + t);
      } else {
        setPayAmount("");
        await loadAll();
      }
    } catch {
      alert("Error registrando pago");
    } finally {
      setBusy(false);
    }
  }

  function onRegistrarPago() {
    const monto = Math.round((Number(payAmount || "0")) * 100);
    if (!monto) { alert("Ingresá un monto válido"); return; }
    registrarPago(monto);
  }

  function onCancelarDeuda() {
    if (saldo <= 0) { alert("No hay saldo pendiente."); return; }
    if (!confirm(\¿Confirmás cancelar la deuda pendiente de $ \?\)) return;
    registrarPago(saldo, "Cancelación total");
  }

  return (
    <div className="card" style={{ padding: 12, marginTop: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
        <strong>Financiación — Orden {orderCode}</strong>
        {loading && <span style={{ opacity: 0.7, fontSize: 12 }}>cargando…</span>}
      </div>

      {(schedule?.length ?? 0) === 0 ? (
        <div style={{ opacity: 0.8, fontSize: 13 }}>No hay cronograma de financiación para esta orden.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="table" style={{ minWidth: 520 }}>
            <thead>
              <tr>
                <th style={{ width: 80 }}>Cuota</th>
                <th style={{ width: 180 }}>Vencimiento</th>
                <th style={{ width: 160, textAlign: "right" }}>Importe</th>
              </tr>
            </thead>
            <tbody>
              {(schedule || []).map((it, idx) => {
                const n = (typeof it.no === "number" ? it.no : it.n) ?? (idx + 1);
                const d = it.dueDate || it.date || "";
                const f = d ? new Date(d) : null;
                return (
                  <tr key={idx}>
                    <td>#{n}</td>
                    <td>{f ? f.toLocaleDateString("es-AR") : "-"}</td>
                    <td style={{ textAlign: "right" }}></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(160px, 1fr))", gap: 8, marginTop: 8 }}>
        <div className="card" style={{ padding: 8 }}><div style={{ fontSize: 12, opacity: 0.75 }}>Total plan</div><div style={{ fontSize: 18, fontWeight: 700 }}></div></div>
        <div className="card" style={{ padding: 8 }}><div style={{ fontSize: 12, opacity: 0.75 }}>Pagado</div><div style={{ fontSize: 18, fontWeight: 700 }}></div></div>
        <div className="card" style={{ padding: 8 }}><div style={{ fontSize: 12, opacity: 0.75 }}>Saldo</div><div style={{ fontSize: 18, fontWeight: 700 }}></div></div>
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
        <label>Monto a pagar
          <input
            type="number"
            step="0.01"
            value={payAmount}
            onChange={e => setPayAmount(e.target.value)}
            style={{ width: 140, marginLeft: 6 }}
            placeholder="0.00"
          />
        </label>
        <button type="button" className="btn btn-success" onClick={onRegistrarPago} disabled={busy}>Registrar pago</button>
        <button type="button" className="btn btn-danger" onClick={onCancelarDeuda} disabled={busy || saldo<=0}>Cancelar deuda</button>
      </div>

      {(payments?.length ?? 0) > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Pagos registrados</div>
          <table className="table" style={{ minWidth: 520 }}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th style={{ textAlign: "right" }}>Monto</th>
                <th>Nota</th>
              </tr>
            </thead>
            <tbody>
              {payments.map(p => {
                const f = p.paidAt ? new Date(p.paidAt) : (p.createdAt ? new Date(p.createdAt) : null);
                return (
                  <tr key={p.id}>
                    <td>{f ? f.toLocaleDateString("es-AR") : "-"}</td>
                    <td style={{ textAlign: "right" }}></td>
                    <td>{p.note || ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}