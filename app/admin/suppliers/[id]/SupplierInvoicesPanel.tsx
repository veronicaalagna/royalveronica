"use client";

import { useEffect, useState } from "react";

type Kind = "PROD" | "SERVICE" | "JV";

type Props = {
  supplierId: string;
  supplierName: string;
  orderId: string;
  onChanged?: () => void; // para refrescar el parent
};

type InvoiceLite = {
  id: string;
  kind: Kind;
  date?: string | null;
  amountGross?: number | null; // IVA incluido (cuando SERVICE/JV)
  items?: Array<{ id: string; productName?: string | null; qty: number; unitCostCents?: number | null }>;
};

const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

export default function SupplierInvoicesPanel({ supplierId, orderId, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [list, setList] = useState<InvoiceLite[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [kind, setKind] = useState<Kind>("PROD");
  const [date, setDate] = useState<string>("");
  const [vatPct, setVatPct] = useState<number>(21);
  const [amountNet, setAmountNet] = useState<number>(0); // SERVICE/JV
  const [prodItems, setProdItems] = useState<Array<{ productId: string; productName?: string; qty: number; unitCostCents: number }>>([]);

  async function load() {
    try {
      setLoading(true);
      setError(null);
      const r = await fetch(`/api/supplier-invoices?orderId=${orderId}`, { cache: "no-store" });
      if (!r.ok) throw new Error("No se pudieron leer facturas");
      const j = await r.json();
      setList(Array.isArray(j) ? j : j?.items ?? []);
    } catch (e: any) {
      setError(e?.message || "Error leyendo facturas");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, orderId]);

  function resetForm() {
    setKind("PROD");
    setDate("");
    setVatPct(21);
    setAmountNet(0);
    setProdItems([]);
  }

  async function createInvoice() {
    try {
      setLoading(true);
      setError(null);

      let body: any = {
        supplierId,
        orderId,
        kind,
        date: date || null,
      };

      if (kind === "PROD") {
        body.items = prodItems
          .filter((it) => it.productId && it.qty > 0)
          .map((it) => ({
            productId: it.productId,
            qty: Number(it.qty),
            unitCostCents: Math.round(Number(it.unitCostCents || 0)),
          }));
        body.vatPct = Number(vatPct);
      } else if (kind === "SERVICE") {
        body.amountNet = Math.round(Number(amountNet || 0)); // centavos netos
        body.vatPct = Number(vatPct);
      } else {
        // JV: valor sin IVA, sin vat
        body.amountNet = Math.round(Number(amountNet || 0));
        body.vatPct = 0;
      }

      const r = await fetch("/api/supplier-invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || "No se pudo crear factura");
      }
      resetForm();
      await load();
      onChanged?.();
    } catch (e: any) {
      setError(e?.message || "Fallo al crear factura");
    } finally {
      setLoading(false);
    }
  }

  async function deleteInvoice(id: string) {
    if (!confirm("¿Eliminar factura?")) return;
    try {
      setLoading(true);
      const r = await fetch(`/api/supplier-invoices/${id}`, { method: "DELETE" });
      if (!r.ok) throw new Error("No se pudo eliminar");
      await load();
      onChanged?.();
    } catch (e: any) {
      alert(e?.message || "Error al eliminar");
    } finally {
      setLoading(false);
    }
  }

  // UI helpers
  const container: React.CSSProperties = { display: "inline-block" };
  const btn: React.CSSProperties = {
    border: "none",
    borderRadius: 8,
    padding: "8px 10px",
    fontSize: 14,
    background: "#2563eb",
    color: "#fff",
  };
  const smallBtn: React.CSSProperties = { ...btn, padding: "6px 8px", fontSize: 12, background: "#334155" };
  const panel: React.CSSProperties = {
    marginTop: 8,
    border: "1px solid #1f2937",
    background: "#0b1220",
    borderRadius: 10,
    padding: 10,
    minWidth: 280,
  };
  const label: React.CSSProperties = { display: "grid", gap: 4, fontSize: 13, marginBottom: 8 };
  const input: React.CSSProperties = {
    height: 36,
    borderRadius: 8,
    padding: "0 8px",
    border: "1px solid #334155",
    background: "#111827",
    color: "#f1f5f9",
    fontSize: 14,
  };
  const row: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" };

  return (
    <div style={container}>
      <button style={btn} onClick={() => setOpen((v) => !v)}>
        {open ? "Cerrar" : "Facturar"}
      </button>

      {open && (
        <div style={panel}>
          {!!error && (
            <div style={{ marginBottom: 8, color: "#fecaca" }}>
              Error: {error}
            </div>
          )}

          {/* Formulario */}
          <div style={{ display: "grid", gap: 8 }}>
            <label style={label}>
              Tipo
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as Kind)}
                style={input}
              >
                <option value="PROD">Productos</option>
                <option value="SERVICE">Servicio</option>
                <option value="JV">JV (sin IVA)</option>
              </select>
            </label>

            <label style={label}>
              Fecha
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={input} />
            </label>

            {kind !== "PROD" && (
              <>
                <label style={label}>
                  {kind === "SERVICE" ? "Importe neto (sin IVA)" : "Importe JV (sin IVA)"}
                  <input
                    type="number"
                    inputMode="numeric"
                    value={amountNet}
                    onChange={(e) => setAmountNet(Number(e.target.value || 0))}
                    style={input}
                  />
                </label>

                <label style={label}>
                  IVA %
                  <input
                    type="number"
                    inputMode="numeric"
                    value={kind === "JV" ? 0 : vatPct}
                    onChange={(e) => setVatPct(Number(e.target.value || 0))}
                    disabled={kind === "JV"}
                    style={{ ...input, opacity: kind === "JV" ? 0.6 : 1 }}
                  />
                </label>
              </>
            )}

            {kind === "PROD" && (
              <div style={{ display: "grid", gap: 8 }}>
                <div style={{ fontSize: 13, opacity: 0.9 }}>Ítems (de la orden). Agregá costo unitario y cantidad.</div>
                {prodItems.map((it, i) => (
                  <div key={i} style={row}>
                    <div style={{ display: "grid", gap: 6 }}>
                      <input
                        placeholder="productId"
                        value={it.productId}
                        onChange={(e) => {
                          const v = e.target.value;
                          setProdItems((arr) => {
                            const c = [...arr];
                            c[i] = { ...c[i], productId: v };
                            return c;
                          });
                        }}
                        style={input}
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="Cantidad"
                          value={it.qty}
                          onChange={(e) => {
                            const v = Number(e.target.value || 0);
                            setProdItems((arr) => {
                              const c = [...arr];
                              c[i] = { ...c[i], qty: v };
                              return c;
                            });
                          }}
                          style={input}
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="Costo unit. (centavos)"
                          value={it.unitCostCents}
                          onChange={(e) => {
                            const v = Number(e.target.value || 0);
                            setProdItems((arr) => {
                              const c = [...arr];
                              c[i] = { ...c[i], unitCostCents: v };
                              return c;
                            });
                          }}
                          style={input}
                        />
                      </div>
                    </div>
                    <button
                      style={smallBtn}
                      onClick={() =>
                        setProdItems((arr) => arr.filter((_, idx) => idx !== i))
                      }
                    >
                      Quitar
                    </button>
                  </div>
                ))}

                <button
                  style={smallBtn}
                  onClick={() =>
                    setProdItems((arr) => [
                      ...arr,
                      { productId: "", qty: 1, unitCostCents: 0 },
                    ])
                  }
                >
                  + Agregar ítem
                </button>

                <label style={label}>
                  IVA % (productos)
                  <input
                    type="number"
                    inputMode="numeric"
                    value={vatPct}
                    onChange={(e) => setVatPct(Number(e.target.value || 0))}
                    style={input}
                  />
                </label>
              </div>
            )}

            <button onClick={createInvoice} style={{ ...smallBtn, background: "#16a34a" }} disabled={loading}>
              {loading ? "Guardando..." : "Guardar factura"}
            </button>
          </div>

          {/* Listado de facturas */}
          <div style={{ marginTop: 10, borderTop: "1px solid #1f2937", paddingTop: 8 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Facturas cargadas</div>
            {loading && <div style={{ fontSize: 13 }}>Cargando...</div>}
            {!loading && list.length === 0 && <div style={{ opacity: 0.7, fontSize: 13 }}>Sin facturas</div>}
            {!loading &&
              list.map((f) => {
                const title =
                  f.kind === "PROD"
                    ? "Productos"
                    : f.kind === "SERVICE"
                    ? "Servicio"
                    : "JV";
                const displayAmount =
                  f.kind === "PROD"
                    ? (f as any).amountGross ?? 0
                    : f.amountGross ?? 0;

                return (
                  <div
                    key={f.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr auto",
                      gap: 8,
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>
                        {title} {f.date ? `· ${new Date(f.date).toLocaleDateString("es-AR")}` : ""}
                      </div>
                      <div style={{ fontSize: 13, opacity: 0.9 }}>
                        {money(Number(displayAmount || 0))}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {/* Para mantenerlo simple: solo eliminar. (Si querés edición inline, lo sumamos después) */}
                      <button
                        style={{ ...smallBtn, background: "#dc2626" }}
                        onClick={() => deleteInvoice(f.id)}
                        disabled={loading}
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
