"use client";

import { useEffect, useMemo, useState } from "react";

/** ========== Endpoints (ajusta si usás otros) ========== */
const API = {
  cardOrders: "/api/orders?paymentMode=CARD",
  bankCreditsList: (orderId?: string) =>
    orderId ? `/api/bank-credits?orderId=${orderId}` : `/api/bank-credits`,
  bankCreditsCRUD: (id?: string) =>
    id ? `/api/bank-credits/${id}` : `/api/bank-credits`,
};

/** ========== Utils ========== */
const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

async function safeJson(res: Response) {
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(txt || `HTTP ${res.status} ${res.statusText}`);
  }
  const t = await res.text();
  return t ? JSON.parse(t) : {};
}

/** ========== Types ========== */
type Order = {
  id: string;
  code: string;
  client?: { id: string; fullName: string } | null;
  financingPlan?: { interestBps: number; installments: number } | null;
  discount: number;
  downPayment: number;
  coinpayAdvance: number;
  items: { qty: number; unitPrice: number }[];
};

type Credit = {
  id: string;
  orderId: string;
  amount: number; // PESOS
  note?: string | null;
  createdAt?: string;
};

/** ========== Page ========== */
export default function BanksPage() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  // Mapa de acreditaciones por orden (para listar/editar/eliminar)
  const [creditsByOrder, setCreditsByOrder] = useState<Map<string, Credit[]>>(
    new Map()
  );

  // Modal de acreditación
  const [creditModal, setCreditModal] = useState<{
    open: boolean;
    orderId?: string;
    editId?: string | null;
    amount: string; // pesos en UI
    note: string;
  }>({ open: false, amount: "", note: "Acreditación" });

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        // 1) Traigo órdenes con pago CARD
        const j = await safeJson(await fetch(API.cardOrders, { cache: "no-store" }));
        const arr = Array.isArray(j) ? j : (j?.items || []);
        const ords: Order[] = arr.map((o: any) => ({
          id: String(o.id),
          code: String(o.code),
          client: o.client
            ? { id: String(o.client.id), fullName: String(o.client.fullName) }
            : null,
          financingPlan: o.financingPlan
            ? {
                interestBps: Number(o.financingPlan.interestBps || 0),
                installments: Number(o.financingPlan.installments || 0),
              }
            : null,
          discount: Number(o.discount || 0),
          downPayment: Number(o.downPayment || 0),
          coinpayAdvance: Number(o.coinpayAdvance || 0),
          items: Array.isArray(o.items)
            ? o.items.map((it: any) => ({
                qty: Number(it.qty || 0),
                unitPrice: Number(it.unitPrice || it.price || 0),
              }))
            : [],
        }));
        setOrders(ords);

        // 2) Cargo acreditaciones por orden (si el endpoint existe)
        const map = new Map<string, Credit[]>();
        await Promise.all(
          ords.map(async (o) => {
            try {
              const cj = await safeJson(
                await fetch(API.bankCreditsList(o.id), { cache: "no-store" })
              );
              const carr: Credit[] = (Array.isArray(cj) ? cj : (cj?.items || [])).map(
                (c: any) => ({
                  id: String(c.id),
                  orderId: String(c.orderId),
                  amount: Number(c.amount || 0), // PESOS
                  note: c.note ?? null,
                  createdAt: c.createdAt,
                })
              );
              map.set(o.id, carr);
            } catch {
              map.set(o.id, []);
            }
          })
        );
        setCreditsByOrder(map);
      } catch (e: any) {
        setErr(e?.message || "No se pudo cargar Bancos");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /** Cálculo por orden (vista simple) */
  function calc(o: Order) {
    const subtotal = o.items.reduce((a, it) => a + it.qty * it.unitPrice, 0);
    const principal = Math.max(
      0,
      subtotal - o.discount - o.downPayment - o.coinpayAdvance
    );
    const interestBps = Number(o.financingPlan?.interestBps || 0);
    const interes = Math.round(principal * (interestBps / 10000));
    const montoAcreditar = principal + interes; // === "Debería acreditar"
    const acreditado =
      (creditsByOrder.get(o.id) || []).reduce((a, c) => a + Number(c.amount || 0), 0) || 0;
    const comisionBanco = Math.max(0, montoAcreditar - acreditado);
    return { principal, interes, montoAcreditar, acreditado, comisionBanco };
  }

  /* ======= Estilos compactos mobile ======= */
  const page: React.CSSProperties = {
    padding: 8,
    maxWidth: 520,
    margin: "0 auto",
    color: "#e5e7eb",
    background: "#0b1120",
    minHeight: "100vh",
  };
  const headerRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  };
  const card: React.CSSProperties = {
    background: "#0f172a",
    border: "1px solid #1f2937",
    borderRadius: 12,
    padding: 10,
    display: "grid",
    gap: 6,
  };
  const row: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    fontSize: 14,
  };
  const tag: React.CSSProperties = {
    fontSize: 11,
    padding: "2px 8px",
    borderRadius: 999,
    background: "#1f2937",
  };
  const btn = (bg: string): React.CSSProperties => ({
    background: bg,
    border: "none",
    color: "#fff",
    borderRadius: 8,
    padding: "6px 8px",
    fontSize: 12,
  });
  const btnGhost: React.CSSProperties = {
    background: "#1f2937",
    color: "#e5e7eb",
    border: "1px solid #334155",
    borderRadius: 8,
    padding: "6px 8px",
    fontSize: 12,
  };
  const input: React.CSSProperties = {
    height: 36,
    borderRadius: 8,
    padding: "0 8px",
    border: "1px solid #334155",
    background: "#111827",
    color: "#f1f5f9",
    fontSize: 14,
  };

  /* ====== Modal acreditación ====== */
  function openCredit(orderId: string, edit?: Credit) {
    setCreditModal({
      open: true,
      orderId,
      editId: edit?.id ?? null,
      amount:
        edit?.amount != null ? String(Math.round(Number(edit.amount))) : "",
      note: edit?.note ?? "Acreditación",
    });
  }
  function closeCredit() {
    setCreditModal((s) => ({ ...s, open: false }));
  }
  async function saveCredit() {
    if (!creditModal.orderId) return;
    const body = {
      orderId: creditModal.orderId,
      amount: Math.round(Number(creditModal.amount || 0)), // PESOS
      note: creditModal.note || null,
    };
    const url = API.bankCreditsCRUD(creditModal.editId || undefined);
    const method = creditModal.editId ? "PUT" : "POST";
    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    try {
      await safeJson(r);
    } catch (e: any) {
      alert(e?.message || "No se pudo guardar la acreditación");
      return;
    }
    closeCredit();
    await reloadCredits(creditModal.orderId);
  }
  async function deleteCredit(idDel: string, orderId: string) {
    if (!confirm("¿Eliminar acreditación?")) return;
    const r = await fetch(API.bankCreditsCRUD(idDel), { method: "DELETE" });
    try {
      await safeJson(r);
    } catch (e: any) {
      alert(e?.message || "No se pudo eliminar la acreditación");
      return;
    }
    await reloadCredits(orderId);
  }
  async function reloadCredits(orderId: string) {
    try {
      const cj = await safeJson(
        await fetch(API.bankCreditsList(orderId), { cache: "no-store" })
      );
      const carr: Credit[] = (Array.isArray(cj) ? cj : (cj?.items || [])).map(
        (c: any) => ({
          id: String(c.id),
          orderId: String(c.orderId),
          amount: Number(c.amount || 0),
          note: c.note ?? null,
          createdAt: c.createdAt,
        })
      );
      setCreditsByOrder((m) => {
        const copy = new Map(m);
        copy.set(orderId, carr);
        return copy;
      });
    } catch {
      // silencio
    }
  }

  /* ========== Totales encabezado ========== */
  const totals = useMemo(() => {
    let deberia = 0;
    let acreditado = 0;
    for (const o of orders) {
      const c = calc(o);
      deberia += c.montoAcreditar;
      acreditado += c.acreditado;
    }
    return { deberia, acreditado };
  }, [orders, creditsByOrder]);

  if (loading) return <main style={page}>Cargando Bancos…</main>;
  if (err)
    return (
      <main style={page}>
        <div
          style={{
            background: "#1f2937",
            border: "1px solid #7f1d1d",
            color: "#fecaca",
            padding: 10,
            borderRadius: 8,
          }}
        >
          {err}
        </div>
      </main>
    );

  return (
    <main style={page}>
      {/* Encabezado compacto */}
      <div style={headerRow}>
        <h1 style={{ fontSize: 18, fontWeight: 800 }}>Bancos</h1>
        <div style={{ display: "flex", gap: 10, fontSize: 12 }}>
          <div>
            Monto a acreditar: <strong>{money(totals.deberia)}</strong>
          </div>
          <div>
            Acreditado: <strong>{money(totals.acreditado)}</strong>
          </div>
        </div>
      </div>

      {/* Lista de órdenes con tarjeta */}
      <div style={{ display: "grid", gap: 8 }}>
        {orders.map((o) => {
          const { principal, interes, montoAcreditar, acreditado, comisionBanco } =
            calc(o);
          const credits = creditsByOrder.get(o.id) || [];
          return (
            <section key={o.id} style={card}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                }}
              >
                <div style={{ fontWeight: 700 }}>
                  {o.code}{" "}
                  {o.client?.fullName ? (
                    <span style={{ opacity: 0.8, fontWeight: 400 }}>
                      · {o.client.fullName}
                    </span>
                  ) : null}
                </div>
                <span style={tag}>
                  {o.financingPlan?.installments
                    ? `${o.financingPlan.installments} cuotas`
                    : "Plan"}
                </span>
              </div>

              <div style={row}>
                <span>Principal financiado</span>
                <strong>{money(principal)}</strong>
              </div>
              <div style={row}>
                <span>Interés del plan</span>
                <strong>{money(interes)}</strong>
              </div>
              <div style={row}>
                <span>💳 Monto a acreditar</span>
                <strong>{money(montoAcreditar)}</strong>
              </div>
              <div style={row}>
                <span>✔️ Acreditado</span>
                <strong>{money(acreditado)}</strong>
              </div>
              <div style={{ ...row, fontSize: 13, opacity: 0.9 }}>
                <span>Comisión banco (estimada)</span>
                <strong>{money(comisionBanco)}</strong>
              </div>

              {/* Acciones */}
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button style={btn("#16a34a")} onClick={() => openCredit(o.id)}>
                  Acreditar
                </button>
              </div>

              {/* Acreditaciones cargadas */}
              {credits.length > 0 && (
                <div
                  style={{
                    background: "#0b1220",
                    border: "1px solid #1f2937",
                    borderRadius: 8,
                    padding: 8,
                    display: "grid",
                    gap: 6,
                    marginTop: 6,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13 }}>Acreditaciones</div>
                  {credits.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12, opacity: 0.8 }}>
                          {c.note || "Acreditación"}
                        </div>
                        <div style={{ fontWeight: 700 }}>{money(c.amount)}</div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button style={btnGhost} onClick={() => openCredit(o.id, c)}>
                          Editar
                        </button>
                        <button
                          style={btn("#dc2626")}
                          onClick={() => deleteCredit(c.id, o.id)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* ===== Modal de acreditación ===== */}
      {creditModal.open && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,.5)",
            display: "grid",
            placeItems: "center",
            padding: 12,
          }}
          onClick={closeCredit}
        >
          <div
            style={{
              background: "#0f172a",
              border: "1px solid #1f2937",
              borderRadius: 12,
              padding: 12,
              display: "grid",
              gap: 8,
              width: "100%",
              maxWidth: 420,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontWeight: 800 }}>
              {creditModal.editId ? "Editar acreditación" : "Nueva acreditación"}
            </div>

            <label style={{ display: "grid", gap: 6 }}>
              Monto (ARS)
              <input
                style={input}
                type="number"
                step={1}
                value={creditModal.amount}
                onChange={(e) =>
                  setCreditModal((s) => ({ ...s, amount: e.target.value }))
                }
              />
            </label>

            <label style={{ display: "grid", gap: 6 }}>
              Nota
              <input
                style={input}
                type="text"
                value={creditModal.note}
                onChange={(e) =>
                  setCreditModal((s) => ({ ...s, note: e.target.value }))
                }
              />
            </label>

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button style={btnGhost} onClick={closeCredit}>
                Cancelar
              </button>
              <button style={btn("#16a34a")} onClick={saveCredit}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
