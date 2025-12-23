"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";

/** ===== Config ===== **/
const INVOICES_API = "/api/client-invoices";
const ORDER_API = (id: string) => `/api/orders/${id}`;

/** ===== Utils ===== **/
const money = (v: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(v || 0));

type PaymentMode = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";

type OrderLite = {
  id: string;
  code: string;
  clientName: string;
  paymentMode: PaymentMode | null;
  discount: number;   // PESOS
  downPayment: number;
  coinpayAdvance: number;
  items: { qty: number; unitPrice: number }[];
  financingPlan?: { interestBps: number } | null;
};

type SupplierInvLite = {
  id: string;
  kind: "PROD" | "SERVICE" | "JV";
  vatPct: number | null;
  totalUnits: number; // PESOS (IVA incl.)
  items?: { qty: number; unitCostCents?: number; productName?: string | null }[];
};

type InvoiceItemDraft = {
  description?: string | null;
  qty: number;
  unitPrice: number; // PESOS
  productId?: string | null;
};

type InvoiceDraft = {
  id?: string;            // para editar
  orderId: string;
  type: "PRODUCTS" | "SERVICES" | "JV";
  vatPct?: number;        // 0..27
  items: InvoiceItemDraft[];
  date?: string | null;
  number?: string | null;
};

type ExistingInvoice = {
  id: string;
  orderId: string;
  type: "PRODUCTS" | "SERVICES" | "JV";
  vatPct: number | null;
  number: string | null;
  date: string | null;
  createdAt: string;
  items: { id: string; description: string | null; qty: number; unitPrice: number | null }[];
  // Enriquecidos:
  _clientName?: string | null;
  _orderCode?: string | null;
};

/** Subtotal ítems (sin descuentos) */
const itemsSubtotal = (o: OrderLite) =>
  (o.items || []).reduce(
    (acc, it) => acc + Number(it.unitPrice || 0) * Number(it.qty || 0),
    0
  );

/** Interés cobrado al cliente (para CARD / OWN_FIN) */
const interesesCobrados = (o: OrderLite): number => {
  if (o.paymentMode !== "CARD" && o.paymentMode !== "OWN_FIN") return 0;
  const bps = Number(o?.financingPlan?.interestBps || 0);
  const ingresos = Math.max(0, itemsSubtotal(o) - Number(o.discount || 0)); // subtotal - descuento
  const principal = Math.max(0, ingresos - Number(o.downPayment || 0) - Number(o.coinpayAdvance || 0));
  return (principal * bps) / 10000;
};

/** Importe total sugerido (según modo de pago) */
function importeSugeridoCliente(
  o: OrderLite,
  supplierTotalsByOrder: Map<string, number>,
  markupPct: number
): number {
  const mode = o.paymentMode || "CASH";
  if (mode === "CARD") {
    const ingresos = Math.max(0, itemsSubtotal(o) - Number(o.discount || 0));
    return ingresos + interesesCobrados(o);
  }
  const base = supplierTotalsByOrder.get(o.id) || 0;
  return Math.round(base * (1 + markupPct));
}

/** Arma el borrador de factura para preview/emisión */
function buildInvoiceDraft(
  o: OrderLite,
  supplierTotalsByOrder: Map<string, number>,
  markupPct: number
): InvoiceDraft {
  if (o.paymentMode === "CARD") {
    const total = importeSugeridoCliente(o, supplierTotalsByOrder, markupPct);
    return {
      orderId: o.id,
      type: "SERVICES",
      vatPct: 0,
      items: [
        {
          description: `Factura orden ${o.code} (tarjeta)`,
          qty: 1,
          unitPrice: Math.round(total),
        },
      ],
    };
  }

  // CASH / OWN_FIN / BANK_FIN
  const total = importeSugeridoCliente(o, supplierTotalsByOrder, markupPct);
  return {
    orderId: o.id,
    type: "SERVICES",
    vatPct: 0,
    items: [
      {
        description: `Factura orden ${o.code} (markup ${Math.round(markupPct * 100)}%)`,
        qty: 1,
        unitPrice: Math.round(total),
      },
    ],
  };
}

/** ======== Client component ======== */
export default function BillingClient({
  orders,
  supplierTotalsPairs,
  supplierInvsPairs,
}: {
  orders: OrderLite[];
  supplierTotalsPairs: [string, number][];
  supplierInvsPairs: [string, SupplierInvLite[]][];
}) {
  const [markupPctByOrder, setMarkupPctByOrder] = useState<Record<string, number>>(
    Object.fromEntries(orders.map((o) => [o.id, 0.15])) // 15% por defecto
  );

  // Preview modal
  const [preview, setPreview] = useState<{ open: boolean; draft?: InvoiceDraft; orderCode?: string }>(
    { open: false }
  );

  // Estado de envío
  const [loadingId, setLoadingId] = useState<string | null>(null);

  // Listado de facturas emitidas (recientes)
  const [invoices, setInvoices] = useState<ExistingInvoice[]>([]);
  const [listLoading, setListLoading] = useState(false);

  // Set de órdenes con al menos una factura (para resaltar)
  const [billedSet, setBilledSet] = useState<Set<string>>(new Set());

  // Modal de edición
  const [editModal, setEditModal] = useState<{ open: boolean; inv?: ExistingInvoice }>(
    { open: false }
  );

  const supplierTotalsByOrder = useMemo(
    () => new Map<string, number>(supplierTotalsPairs),
    [supplierTotalsPairs]
  );
  const supplierInvsByOrder = useMemo(
    () => new Map<string, SupplierInvLite[]>(supplierInvsPairs),
    [supplierInvsPairs]
  );

  const setPct = (orderId: string, pctStr: string) => {
    const v = Number(pctStr.replace(",", "."));
    if (Number.isFinite(v)) {
      setMarkupPctByOrder((s) => ({ ...s, [orderId]: Math.max(0, v / 100) }));
    }
  };

  /** ------- API helpers ------- */
  async function fetchInvoices() {
    setListLoading(true);
    try {
      const r = await fetch(`${INVOICES_API}?limit=50&order=desc`);
      if (!r.ok) throw new Error(await r.text());
      const j = await r.json();
      const list: ExistingInvoice[] = Array.isArray(j?.items) ? j.items : Array.isArray(j) ? j : [];

      // Enriquecer con cliente + código de orden si no vienen
      const enriched = await Promise.all(
        list.map(async (iv) => {
          if (iv._clientName && iv._orderCode) return iv;
          try {
            const rr = await fetch(ORDER_API(iv.orderId), { cache: "no-store" });
            if (rr.ok) {
              const oj = await rr.json();
              const order = (oj?.order ?? oj) as any;
              return {
                ...iv,
                _orderCode: String(order?.code ?? ""),
                _clientName: String(order?.client?.fullName ?? ""),
              };
            }
          } catch {
            // ignore
          }
          return iv;
        })
      );

      setInvoices(enriched);

      // Actualizar set de órdenes con factura
      const ids = new Set<string>(enriched.map((iv) => iv.orderId));
      setBilledSet(ids);
    } catch {
      // silencioso
    } finally {
      setListLoading(false);
    }
  }

  useEffect(() => {
    fetchInvoices();
  }, []);

  async function createInvoice(draft: InvoiceDraft) {
    const r = await fetch(INVOICES_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    if (!r.ok) throw new Error(await r.text());
  }

  async function updateInvoice(id: string, patch: Partial<InvoiceDraft>) {
    const r = await fetch(`${INVOICES_API}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!r.ok) throw new Error(await r.text());
  }

  async function deleteInvoice(id: string) {
    const r = await fetch(`${INVOICES_API}/${id}`, { method: "DELETE" });
    if (!r.ok) throw new Error(await r.text());
  }

  /** ------- acciones ------- */
  const abrirPreview = (o: OrderLite) => {
    const pct = markupPctByOrder[o.id] ?? 0.15;
    const draft = buildInvoiceDraft(o, supplierTotalsByOrder, pct);
    setPreview({ open: true, draft, orderCode: o.code });
  };

  const emitir = async (o: OrderLite) => {
    const pct = markupPctByOrder[o.id] ?? 0.15;
    const draft = buildInvoiceDraft(o, supplierTotalsByOrder, pct);

    try {
      setLoadingId(o.id);
      await createInvoice(draft);
      setPreview({ open: false });
      await fetchInvoices(); // refresca lista + billedSet
      alert("Factura emitida correctamente.");
    } catch (e: any) {
      alert(`No se pudo emitir la factura: ${e?.message || e}`);
    } finally {
      setLoadingId(null);
    }
  };

  const guardarEdicion = async () => {
    if (!editModal.inv) return;
    const form = document.getElementById("edit-form") as HTMLFormElement | null;
    if (!form) return;

    const fd = new FormData(form);
    const vatPct = Number(fd.get("vatPct") || 0);
    const type = String(fd.get("type") || "SERVICES") as InvoiceDraft["type"];
    const desc = String(fd.get("desc") || "");
    const qty = Number(fd.get("qty") || 1);
    const unitPrice = Math.round(Number(fd.get("unitPrice") || 0));

    try {
      await updateInvoice(editModal.inv.id, {
        type,
        vatPct,
        items: [{ description: desc, qty, unitPrice }],
      });
      setEditModal({ open: false });
      await fetchInvoices();
      alert("Factura actualizada.");
    } catch (e: any) {
      alert(`No se pudo actualizar: ${e?.message || e}`);
    }
  };

  const eliminar = async (id: string) => {
    if (!confirm("¿Eliminar la factura?")) return;
    try {
      await deleteInvoice(id);
      await fetchInvoices();
      alert("Factura eliminada.");
    } catch (e: any) {
      alert(`No se pudo eliminar: ${e?.message || e}`);
    }
  };

  /** ------- estilos ------- */
  const pill = (txt: string) => ({
    background: "#0b1220",
    border: "1px solid #334155",
    borderRadius: 8,
    padding: "6px 8px",
    fontSize: 12,
    color: "#e2e8f0",
    display: "inline-block",
    marginRight: 6,
  } as React.CSSProperties);

  const input = {
    height: 36,
    borderRadius: 8,
    padding: "0 8px",
    border: "1px solid #334155",
    background: "#111827",
    color: "#f1f5f9",
    fontSize: 14,
    width: 100,
  } as React.CSSProperties;

  const btn = (bg: string) =>
    ({
      background: bg,
      border: 0,
      color: "#fff",
      borderRadius: 8,
      padding: "8px 10px",
      fontSize: 13,
      cursor: "pointer",
    } as React.CSSProperties);

  const baseCard: React.CSSProperties = {
    background: "#0f172a",
    border: "1px solid #334155",
    borderRadius: 12,
    padding: 12,
    display: "grid",
    gap: 10,
  };

  /** ------- render ------- */
  return (
    <section style={{ display: "grid", gap: 16 }}>
      {/* Órdenes */}
      <div style={{ display: "grid", gap: 12 }}>
        {orders.length === 0 && (
          <div style={{ color: "#94a3b8", textAlign: "center" }}>No hay órdenes recientes.</div>
        )}

        {orders.map((o) => {
          const pct = markupPctByOrder[o.id] ?? 0.15;
          const sug = importeSugeridoCliente(o, supplierTotalsByOrder, pct);
          const invs = supplierInvsByOrder.get(o.id) || [];
          const sumaProv = invs.reduce((a, v) => a + v.totalUnits, 0);

          const billed = billedSet.has(o.id);
          const cardStyle: React.CSSProperties = billed
            ? { ...baseCard, background: "#0b1f15", border: "1px solid #16a34a" }
            : baseCard;

          return (
            <div key={o.id} style={cardStyle}>
              <div style={{ display: "grid", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ fontWeight: 800 }}>
                    Orden <span style={{ opacity: 0.8 }}>{o.code}</span>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {billed && (
                      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: "#14532d", border: "1px solid #16a34a", color: "#d1fae5" }}>
                        FACTURADA
                      </span>
                    )}
                    <div style={{ fontSize: 12, padding: "2px 8px", borderRadius: 999, background: "#1f2937" }}>
                      {o.paymentMode || "—"}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: 13, opacity: 0.9 }}>
                  Cliente: <strong>{o.clientName}</strong>
                </div>
              </div>

              <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
                <div>
                  <span style={pill("x")}>Subtotal ítems</span> <strong>{money(itemsSubtotal(o))}</strong>
                </div>
                <div>
                  <span style={pill("x")}>Descuento</span> <strong>{money(o.discount)}</strong>
                </div>

                {(o.paymentMode === "CARD" || o.paymentMode === "OWN_FIN") && (
                  <div>
                    <span style={pill("x")}>Intereses plan</span>{" "}
                    <strong>{money(interesesCobrados(o))}</strong>
                  </div>
                )}

                {/* Facturas de proveedor de esta orden */}
                <div style={{ background: "#0b1220", border: "1px solid #1f2937", borderRadius: 8, padding: 8 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>Facturas proveedor</div>
                  {invs.length === 0 ? (
                    <div style={{ fontSize: 13, opacity: 0.8 }}>No hay facturas cargadas.</div>
                  ) : (
                    <ul style={{ margin: "6px 0 0 16px", fontSize: 13 }}>
                      {invs.map((iv) => (
                        <li key={iv.id} style={{ marginBottom: 2 }}>
                          {iv.kind} {iv.vatPct != null ? `(IVA ${iv.vatPct}%)` : ""} — <strong>{money(iv.totalUnits)}</strong>
                          {iv.items && iv.items.length > 0 && (
                            <span style={{ opacity: 0.8 }}> — {iv.items.length} ítem(s)</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div style={{ textAlign: "right", marginTop: 6, fontWeight: 700 }}>
                    Total facturas proveedor: {money(sumaProv)}
                  </div>
                </div>

                {(o.paymentMode === "CASH" || o.paymentMode === "OWN_FIN" || o.paymentMode === "BANK_FIN") && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={pill("x")}>Markup %</span>
                    <input
                      type="number"
                      step={1}
                      min={0}
                      defaultValue={15}
                      onChange={(e) => setPct(o.id, e.target.value)}
                      style={input}
                      disabled={billed}
                    />
                    <span style={{ opacity: 0.8, fontSize: 12 }}>
                      (aplicado sobre la suma de facturas de proveedor)
                    </span>
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ fontWeight: 800 }}>Sugerido a facturar</div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{money(sug)}</div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  style={btn(billed ? "#475569" : "#0ea5e9")}
                  onClick={() => abrirPreview(o)}
                  disabled={billed}
                >
                  Previsualizar
                </button>
                <button
                  style={btn(billed ? "#475569" : "#22c55e")}
                  onClick={() => emitir(o)}
                  disabled={loadingId === o.id || billed}
                >
                  {loadingId === o.id ? "Emitiendo..." : "Emitir factura"}
                </button>
                <Link
                  href={`/admin/orders/${o.id}`}
                  style={{
                    ...btn("#334155"),
                    textDecoration: "none",
                    display: "inline-block",
                    textAlign: "center",
                  }}
                >
                  Ver orden
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Facturas emitidas */}
      <section style={{ ...baseCard, gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Facturas emitidas (recientes)</h2>
          <button style={btn("#334155")} onClick={fetchInvoices} disabled={listLoading}>
            {listLoading ? "Actualizando…" : "Actualizar"}
          </button>
        </div>

        {invoices.length === 0 ? (
          <div style={{ color: "#94a3b8" }}>No hay facturas emitidas.</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {invoices.map((iv, idx) => {
              const net = iv.items.reduce(
                (a, it) => a + (Number(it.unitPrice || 0) * Number(it.qty || 0)),
                0
              );
              const corr = idx + 1; // correlativo visual

              return (
                <div
                  key={iv.id}
                  style={{
                    background: "#0b1220",
                    border: "1px solid #1f2937",
                    borderRadius: 8,
                    padding: 10,
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ display: "grid" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 12, background: "#1f2937", padding: "2px 8px", borderRadius: 999 }}>
                          #{corr}
                        </span>
                        <div style={{ fontWeight: 700 }}>
                          {/* Si no hay número, usamos el correlativo (antes mostraba un trozo del id) */}
                          N° {iv.number || corr}
                        </div>
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>
                        Cliente: <b>{iv._clientName || "—"}</b> · Orden: <b>{iv._orderCode || "—"}</b>
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.8 }}>
                        {iv.type} {iv.vatPct != null ? `(IVA ${iv.vatPct}%)` : ""}
                        {" · "}
                        {iv.date ? new Date(iv.date).toLocaleDateString() : new Date(iv.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div style={{ fontWeight: 800 }}>{money(net)}</div>
                  </div>

                  {iv.items.length > 0 && (
                    <ul style={{ margin: "4px 0 0 16px", fontSize: 13 }}>
                      {iv.items.map((it) => (
                        <li key={it.id}>
                          {it.description || "Ítem"} — {it.qty} × {money(Number(it.unitPrice || 0))}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                    <button
                      style={btn("#0ea5e9")}
                      onClick={() => setEditModal({ open: true, inv: iv })}
                    >
                      Editar
                    </button>
                    <button
                      style={btn("#dc2626")}
                      onClick={() => eliminar(iv.id)}
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ====== MODAL PREVIEW ====== */}
      {preview.open && preview.draft && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", padding: 12 }}
          onClick={() => setPreview({ open: false })}
        >
          <div
            style={{ background: "#0f172a", border: "1px solid #1f2937", borderRadius: 12, padding: 12, display: "grid", gap: 8, width: "100%", maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontWeight: 800, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Previsualización factura — Orden {preview.orderCode}</span>
              <button style={btn("#334155")} onClick={() => setPreview({ open: false })}>Cerrar</button>
            </div>

            <div style={{ background: "#0b1220", border: "1px solid #1f2937", borderRadius: 8, padding: 10 }}>
              <div style={{ fontSize: 12, opacity: 0.8 }}>
                Tipo: <b>{preview.draft.type}</b> {preview.draft.vatPct != null ? `(IVA ${preview.draft.vatPct}%)` : ""}
              </div>
              <ul style={{ margin: "6px 0 0 16px" }}>
                {preview.draft.items.map((it, i) => (
                  <li key={i} style={{ fontSize: 14 }}>
                    {it.description || "Ítem"} — {it.qty} × {money(it.unitPrice)}
                  </li>
                ))}
              </ul>
              <div style={{ textAlign: "right", fontWeight: 800, marginTop: 8 }}>
                Total: {money(preview.draft.items.reduce((a, it) => a + it.qty * it.unitPrice, 0))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====== MODAL EDITAR FACTURA ====== */}
      {editModal.open && editModal.inv && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", padding: 12 }}
          onClick={() => setEditModal({ open: false })}
        >
          <div
            style={{ background: "#0f172a", border: "1px solid #1f2937", borderRadius: 12, padding: 12, display: "grid", gap: 8, width: "100%", maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontWeight: 800, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Editar factura #{editModal.inv.number || (invoices.findIndex(x => x.id === editModal.inv!.id) + 1)}</span>
              <button style={btn("#334155")} onClick={() => setEditModal({ open: false })}>Cerrar</button>
            </div>

            {/* Simple: editamos 1 ítem resumen */}
            <form id="edit-form" style={{ display: "grid", gap: 8 }}>
              <label style={{ display: "grid", gap: 4 }}>
                Tipo
                <select
                  name="type"
                  defaultValue={editModal.inv.type}
                  style={{ height: 36, borderRadius: 8, padding: "0 8px", border: "1px solid #334155", background: "#111827", color: "#f1f5f9" }}
                >
                  <option value="SERVICES">SERVICES</option>
                  <option value="PRODUCTS">PRODUCTS</option>
                  <option value="JV">JV</option>
                </select>
              </label>

              <label style={{ display: "grid", gap: 4 }}>
                IVA (%)
                <input
                  name="vatPct"
                  type="number"
                  min={0}
                  max={27}
                  step={1}
                  defaultValue={editModal.inv.vatPct ?? 0}
                  style={{ height: 36, borderRadius: 8, padding: "0 8px", border: "1px solid #334155", background: "#111827", color: "#f1f5f9" }}
                />
              </label>

              <label style={{ display: "grid", gap: 4 }}>
                Descripción
                <input
                  name="desc"
                  type="text"
                  defaultValue={editModal.inv.items[0]?.description || `Factura orden`}
                  style={{ height: 36, borderRadius: 8, padding: "0 8px", border: "1px solid #334155", background: "#111827", color: "#f1f5f9" }}
                />
              </label>

              <div style={{ display: "flex", gap: 8 }}>
                <label style={{ display: "grid", gap: 4, flex: 1 }}>
                  Cantidad
                  <input
                    name="qty"
                    type="number"
                    min={1}
                    step={1}
                    defaultValue={editModal.inv.items[0]?.qty ?? 1}
                    style={{ height: 36, borderRadius: 8, padding: "0 8px", border: "1px solid #334155", background: "#111827", color: "#f1f5f9" }}
                  />
                </label>
                <label style={{ display: "grid", gap: 4, flex: 1 }}>
                  Precio unitario (ARS)
                  <input
                    name="unitPrice"
                    type="number"
                    step={1}
                    defaultValue={Math.round(Number(editModal.inv.items[0]?.unitPrice || 0))}
                    style={{ height: 36, borderRadius: 8, padding: "0 8px", border: "1px solid #334155", background: "#111827", color: "#f1f5f9" }}
                  />
                </label>
              </div>
            </form>

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button style={btn("#16a34a")} onClick={guardarEdicion}>Guardar cambios</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
