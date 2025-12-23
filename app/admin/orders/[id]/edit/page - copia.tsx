"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type PM = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";
type IdName = { id: string; name: string };
type ProductLite = { id: string; name: string; price: number };
type Item = { productId: string; qty: number; unitPrice: number };
type Plan = { id: string; installments: number; interestBps: number };

const asArray = (j: any) =>
  Array.isArray(j) ? j : (j?.items || j?.products || j?.data || j?.result || []);

function normalizeProducts(j: any): ProductLite[] {
  return asArray(j).map((p: any) => ({
    id: String(p.id),
    name: String(p.name ?? p.title ?? "Producto"),
    price: Number(p.salePrice ?? p.price ?? p.listprice ?? p.listPrice ?? 0) || 0,
  }));
}
function normalizeSimple(j: any): IdName[] {
  return asArray(j).map((x: any) => ({
    id: String(x.id),
    name: String(x.name ?? x.fullName ?? x.title ?? "Sin nombre"),
  }));
}

export default function OrderEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [clients, setClients] = useState<IdName[]>([]);
  const [sellers, setSellers] = useState<IdName[]>([]);
  const [alliances, setAlliances] = useState<IdName[]>([]);
  const [suppliers, setSuppliers] = useState<IdName[]>([]);
  const [productsList, setProductsList] = useState<ProductLite[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);

  const [clientId, setClientId] = useState<string>("");
  const [sellerId, setSellerId] = useState<string>("");
  const [allianceId, setAllianceId] = useState<string>("");
  const [supplierId, setSupplierId] = useState<string>("");

  const [paymentMode, setPaymentMode] = useState<PM>("CASH");
  const [financingPlanId, setFinancingPlanId] = useState<string>("");

  const [discount, setDiscount] = useState<number>(0);
  const [down, setDown] = useState<number>(0);
  const [coinpay, setCoinpay] = useState<number>(0);

  const [items, setItems] = useState<Item[]>([{ productId: "", qty: 1, unitPrice: 0 }]);

  // ====== carga catálogos + detalle ======
  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [cRes, sRes, aRes, supRes, pRes, orderRes] = await Promise.all([
          fetch("/api/clients"),
          fetch("/api/sellers"),
          fetch("/api/alliances"),
          fetch("/api/suppliers"),
          fetch("/api/products"),
          fetch(`/api/orders/${id}`, { cache: "no-store" }),
        ]);

        const [cJ, sJ, aJ, supJ, pJ, orderJ] = await Promise.all([
          cRes.json().catch(() => []),
          sRes.json().catch(() => []),
          aRes.json().catch(() => []),
          supRes.json().catch(() => []),
          pRes.json().catch(() => []),
          orderRes.json(),
        ]);

        setClients(normalizeSimple(cJ));
        setSellers(normalizeSimple(sJ));
        setAlliances(normalizeSimple(aJ));
        setSuppliers(normalizeSimple(supJ));
        setProductsList(normalizeProducts(pJ));

        setPaymentMode(orderJ.paymentMode as PM);
        setClientId(orderJ.client?.id || "");
        setSellerId(orderJ.seller?.id || "");
        setAllianceId(orderJ.alliance?.id || "");
        setSupplierId(orderJ.supplier?.id || "");
        setFinancingPlanId(orderJ.financingPlanId || "");
        setDiscount(Number(orderJ.discount || 0));
        setDown(Number(orderJ.downPayment || 0));
        setCoinpay(Number(orderJ.coinpayAdvance || 0));
        setItems(
          Array.isArray(orderJ.items) && orderJ.items.length
            ? orderJ.items.map((it: any) => ({
                productId: String(it.productId || ""),
                qty: Number(it.qty || 1),
                unitPrice: Number(it.unitPrice || 0),
              }))
            : [{ productId: "", qty: 1, unitPrice: 0 }]
        );

        // cargar planes del modo actual
        const plansRes = await fetch(`/api/financing-rates?mode=${orderJ.paymentMode}`);
        const plJ = await plansRes.json().catch(() => []);
        setPlans(Array.isArray(plJ) ? plJ : []);
      } catch (e: any) {
        setError(e?.message || "No se pudo cargar la orden");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  // ====== recargar planes si cambia el modo ======
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`/api/financing-rates?mode=${paymentMode}`);
        const j = await r.json().catch(() => []);
        setPlans(Array.isArray(j) ? j : []);
      } catch {
        setPlans([]);
      }
      // si el plan actual no aplica, lo dejamos tal cual; el usuario puede cambiarlo
    })();
  }, [paymentMode]);

  // ====== helpers items ======
  const priceById = useMemo(
    () => new Map(productsList.map((p) => [p.id, Number(p.price) || 0])),
    [productsList]
  );

  function addItem() {
    setItems((arr) => [...arr, { productId: "", qty: 1, unitPrice: 0 }]);
  }
  function removeItem(idx: number) {
    setItems((arr) => arr.filter((_, i) => i !== idx));
  }
  function setItem(idx: number, patch: Partial<Item>) {
    setItems((arr) => {
      const copy = arr.map((x, i) => (i === idx ? { ...x, ...patch } : x));
      if (Object.prototype.hasOwnProperty.call(patch, "productId")) {
        const pid = String(patch.productId || "");
        copy[idx].unitPrice = Number(priceById.get(pid) ?? copy[idx].unitPrice ?? 0);
      }
      return copy;
    });
  }

  // ====== cálculos ======
  const subtotal = items.reduce(
    (a, it) => a + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0),
    0
  );

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === financingPlanId) || null,
    [plans, financingPlanId]
  );

  const financedBase = Math.max(0, subtotal - Number(discount || 0) - Number(down || 0) - Number(coinpay || 0));
  const interestPct = selectedPlan ? (Number(selectedPlan.interestBps || 0) / 10000) : 0;
  const totalWithInterest =
    paymentMode === "CASH" || !selectedPlan ? financedBase : Math.round(financedBase * (1 + interestPct));
  const installments = selectedPlan?.installments || 1;
  const installmentValue = Math.round(totalWithInterest / Math.max(1, installments));

  // ====== submit ======
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        clientId: clientId || null,
        sellerId: sellerId || null,
        allianceId: allianceId || null,
        supplierId: supplierId || null,
        paymentMode,
        financingPlanId: financingPlanId || null,
        discount: Number(discount || 0),
        downPayment: Number(down || 0),
        coinpayAdvance: Number(coinpay || 0),
        items: items
          .filter((it) => it.productId && Number(it.qty) > 0)
          .map((it) => ({
            productId: it.productId,
            qty: Number(it.qty),
            unitPrice: Number(it.unitPrice || 0),
          })),
      };

      const r = await fetch(`/api/orders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || "No se pudo actualizar");
      }
      // evitar “no encontrada”
      router.replace(`/admin/orders`);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main style={{ padding: 12, fontSize: 14 }}>Cargando...</main>;

  // ====== estilos compactos mobile-first ======
  const pageStyle: React.CSSProperties = { padding: 8, maxWidth: 460, margin: "0 auto" };
  const cardStyle: React.CSSProperties = {
    background: "#0f172a",
    color: "#f1f5f9",
    borderRadius: 10,
    padding: 10,
    display: "grid",
    gap: 8,
  };
  const labelStyle: React.CSSProperties = { display: "grid", gap: 4, fontSize: 13 };
  const controlBase: React.CSSProperties = {
    height: 36,
    borderRadius: 8,
    padding: "0 8px",
    border: "1px solid #334155",
    background: "#111827",
    color: "#f1f5f9",
    fontSize: 14,
  };
  const selectStyle: React.CSSProperties = { ...controlBase };
  const inputStyle: React.CSSProperties = { ...controlBase };
  const rowBetween: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" };
  const smallMuted: React.CSSProperties = { fontSize: 12, opacity: 0.8 };

  const btn = (bg: string, fg = "#fff"): React.CSSProperties => ({
    background: bg,
    color: fg,
    border: "none",
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: 14,
    lineHeight: 1,
  });
  const btnPrimary = btn("#2563eb");
  const btnGhost = btn("#334155");
  const btnDanger = btn("#dc2626");

  return (
    <main style={pageStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: "#f8fafc" }}>Editar orden</h1>
        <Link href={`/admin/orders/${id}`} style={btnGhost}>Cancelar</Link>
      </div>

      {error && (
        <div style={{ ...cardStyle, background: "#1f2937", color: "#fecaca" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      <form onSubmit={onSubmit} style={{ display: "grid", gap: 10 }}>
        {/* Datos principales */}
        <section style={cardStyle}>
          <label style={labelStyle}>
            Cliente
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} style={selectStyle}>
              <option value="">-- elegir --</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>

          <label style={labelStyle}>
            Vendedor
            <select value={sellerId} onChange={(e) => setSellerId(e.target.value)} style={selectStyle}>
              <option value="">(sin vendedor)</option>
              {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>

          <label style={labelStyle}>
            Alianza
            <select value={allianceId} onChange={(e) => setAllianceId(e.target.value)} style={selectStyle}>
              <option value="">(sin alianza)</option>
              {alliances.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>

          <label style={labelStyle}>
            Proveedor
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} style={selectStyle}>
              <option value="">(sin proveedor)</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <label style={labelStyle}>
              Descuento
              <input type="number" step="1" value={discount} onChange={(e) => setDiscount(Number(e.target.value || 0))} style={inputStyle}/>
            </label>
            <label style={labelStyle}>
              Anticipo
              <input type="number" step="1" value={down} onChange={(e) => setDown(Number(e.target.value || 0))} style={inputStyle}/>
            </label>
          </div>

          <label style={labelStyle}>
            Coinpay
            <input type="number" step="1" value={coinpay} onChange={(e) => setCoinpay(Number(e.target.value || 0))} style={inputStyle}/>
          </label>
        </section>

        {/* Pago */}
        <section style={cardStyle}>
          <label style={labelStyle}>
            Modo de pago
            <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PM)} style={selectStyle}>
              <option value="CASH">Efectivo</option>
              <option value="OWN_FIN">Financiación Propia</option>
              <option value="CARD">Tarjeta</option>
              <option value="BANK_FIN">Financiación Empresa</option>
            </select>
          </label>

          <label style={labelStyle}>
            Plan
            <select
              value={financingPlanId}
              onChange={(e) => setFinancingPlanId(e.target.value)}
              disabled={paymentMode === "CASH"}
              style={{ ...selectStyle, opacity: paymentMode === "CASH" ? 0.6 : 1 }}
            >
              <option value="">-- elegir --</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.installments} cuotas — {(Number(p.interestBps || 0) / 100).toFixed(2)}%
                </option>
              ))}
            </select>
          </label>

          {/* Resumen financiero */}
          <div style={{ borderTop: "1px solid #334155", paddingTop: 6, display: "grid", gap: 6 }}>
            <div style={{ ...rowBetween, fontSize: 14 }}>
              <span>Subtotal</span>
              <strong>${subtotal.toFixed(0)}</strong>
            </div>
            <div style={{ ...rowBetween, fontSize: 14 }}>
              <span>Base financiada (subt - desc - anticipo - coinpay)</span>
              <strong>${financedBase.toFixed(0)}</strong>
            </div>
            <div style={{ ...rowBetween, fontSize: 14 }}>
              <span>Interés</span>
              <strong>{(interestPct * 100).toFixed(2)}%</strong>
            </div>
            <div style={{ ...rowBetween, fontSize: 14 }}>
              <span>Total financiado</span>
              <strong>${totalWithInterest.toFixed(0)}</strong>
            </div>
            <div style={{ ...rowBetween, fontSize: 14 }}>
              <span>Cuotas</span>
              <strong>{installments} × ${installmentValue.toFixed(0)}</strong>
            </div>
            <div style={smallMuted}>* Si elegís “Efectivo” o no hay plan, no se aplica interés.</div>
          </div>
        </section>

        {/* Ítems */}
        <section style={{ ...cardStyle, gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Items</div>

          {items.map((it, idx) => {
            const up = Number(it.unitPrice || 0);
            const q = Number(it.qty || 0);
            const sub = q * up;

            return (
              <div key={idx} style={{ border: "1px solid #334155", borderRadius: 8, padding: 8, display: "grid", gap: 8, background: "#0b1220" }}>
                <label style={labelStyle}>
                  Producto
                  <select
                    value={it.productId}
                    onChange={(e) => setItem(idx, { productId: e.target.value })}
                    style={selectStyle}
                  >
                    <option value="">-- elegir --</option>
                    {productsList.map((pp) => (
                      <option key={pp.id} value={pp.id}>{pp.name}</option>
                    ))}
                  </select>
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "92px 1fr", gap: 8 }}>
                  <label style={labelStyle}>
                    Cantidad
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={it.qty}
                      onChange={(e) => setItem(idx, { qty: Number(e.target.value || 0) })}
                      style={inputStyle}
                    />
                  </label>
                  <label style={labelStyle}>
                    Precio
                    <input
                      type="number"
                      step="1"
                      value={it.unitPrice}
                      onChange={(e) => setItem(idx, { unitPrice: Number(e.target.value || 0) })}
                      style={inputStyle}
                    />
                  </label>
                </div>

                <div style={{ ...rowBetween, marginTop: 2 }}>
                  <div style={{ opacity: 0.85, fontSize: 13 }}>Subtotal</div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>${sub.toFixed(0)}</div>
                </div>
                <div>
                  <button type="button" onClick={() => removeItem(idx)} style={btnDanger}>Quitar</button>
                </div>
              </div>
            );
          })}

          <button type="button" onClick={addItem} style={btnGhost}>+ Agregar item</button>
        </section>

        {/* Acciones */}
        <section style={{ ...cardStyle, gap: 6 }}>
          <div style={{ ...rowBetween, fontSize: 14 }}>
            <span>Subtotal items</span>
            <strong>${subtotal.toFixed(0)}</strong>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Link href={`/admin/orders/${id}`} style={btnGhost}>Cancelar</Link>
            <button style={btnPrimary} disabled={saving}>
              {saving ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </section>
      </form>
    </main>
  );
}
