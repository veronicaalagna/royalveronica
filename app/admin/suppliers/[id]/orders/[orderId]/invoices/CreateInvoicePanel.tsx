"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type OrderItem = { id: string; productName: string; qty: number; unitPrice: number };
type InvoiceType = "PRODUCTS" | "SERVICES" | "JV";

function parsePesosToCents(v: string) {
  if (!v) return 0;
  const n = Number(String(v).replace(/\./g, "").replace(",", "."));
  return Math.round((isNaN(n) ? 0 : n) * 100);
}
function centsToPesosString(c: number) {
  const n = (Number(c || 0) / 100);
  return n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function moneyCents(n: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" }).format((Number(n || 0)) / 100);
}

export default function CreateInvoicePanel({
  orderId,
  items,
}: {
  orderId: string;
  items: OrderItem[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [type, setType] = useState<InvoiceType>("PRODUCTS");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState<string>(""); // opcional yyyy-mm-dd

  // Draft para PRODUCTS: include + unitCostPesos (string)
  const [prodDraft, setProdDraft] = useState(
    () =>
      items.map((it) => ({
        orderItemId: it.id,
        include: true,
        productName: it.productName,
        qty: it.qty,
        unitCostPesos: centsToPesosString(it.unitPrice), // default = unitPrice de la orden
      })) as Array<{
        orderItemId: string;
        include: boolean;
        productName: string;
        qty: number;
        unitCostPesos: string;
      }>
  );

  function updLine(idx: number, patch: Partial<(typeof prodDraft)[number]>) {
    setProdDraft((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], ...patch };
      return copy;
    });
  }

  const prodTotal = useMemo(() => {
    return prodDraft.reduce((acc, l) => {
      if (!l.include) return acc;
      return acc + parsePesosToCents(l.unitCostPesos) * l.qty;
    }, 0);
  }, [prodDraft]);

  // SERVICE / JV
  const [svcDesc, setSvcDesc] = useState("");
  const [svcAmount, setSvcAmount] = useState(""); // pesos string
  const svcTotal = useMemo(() => parsePesosToCents(svcAmount), [svcAmount]);

  async function submit() {
    try {
      setBusy(true);
      setMsg(null);

      let payload: any = { orderId, type, number: number || null };
      if (date) payload.date = date;

      if (type === "PRODUCTS") {
        const lines = prodDraft
          .filter((l) => l.include)
          .map((l) => ({
            description: l.productName,
            qty: l.qty,
            unitPrice: parsePesosToCents(l.unitCostPesos), // CENTAVOS
          }));
        if (!lines.length) {
          setMsg("Seleccioná al menos un renglón para facturar.");
          return;
        }
        payload.items = lines;
      } else {
        const cents = parsePesosToCents(svcAmount);
        if (!svcDesc.trim() || cents <= 0) {
          setMsg("Completá descripción e importe válido.");
          return;
        }
        payload.items = [{ description: svcDesc.trim(), qty: 1, unitPrice: cents }];
      }

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error || "Error al crear la factura");
      }

      setMsg("Factura creada con éxito.");
      setNumber("");
      setSvcDesc("");
      setSvcAmount("");
      router.refresh();
    } catch (err: any) {
      setMsg(err?.message || "No se pudo crear la factura.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" style={{ padding: 12, marginBottom: 12 }}>
      <h3 style={{ margin: "0 0 8px 0" }}>Crear factura del proveedor</h3>

      <div style={{ display: "grid", gap: 8, gridTemplateColumns: "1fr 1fr 1fr 1fr" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            className={`btn ${type === "PRODUCTS" ? "btn-success" : "btn-secondary"}`}
            onClick={() => setType("PRODUCTS")}
            type="button"
          >
            Productos
          </button>
          <button
            className={`btn ${type === "SERVICES" ? "btn-success" : "btn-secondary"}`}
            onClick={() => setType("SERVICES")}
            type="button"
          >
            Servicio
          </button>
          <button
            className={`btn ${type === "JV" ? "btn-success" : "btn-secondary"}`}
            onClick={() => setType("JV")}
            type="button"
          >
            JV (sin IVA)
          </button>
        </div>

        <input
          className="input"
          placeholder="Número de comprobante"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
        />
        <input
          className="input"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <div />
      </div>

      {type === "PRODUCTS" ? (
        <>
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table className="table rt">
              <thead>
                <tr>
                  <th>Usar</th>
                  <th>Producto</th>
                  <th style={{ textAlign: "right" }}>Cantidad</th>
                  <th style={{ textAlign: "right" }}>Costo unit. (ARS)</th>
                  <th style={{ textAlign: "right" }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {prodDraft.map((l, idx) => {
                  const unit = parsePesosToCents(l.unitCostPesos);
                  const sub = unit * l.qty;
                  return (
                    <tr key={l.orderItemId}>
                      <td>
                        <input
                          type="checkbox"
                          checked={l.include}
                          onChange={(e) => updLine(idx, { include: e.target.checked })}
                        />
                      </td>
                      <td>{l.productName}</td>
                      <td style={{ textAlign: "right" }}>{l.qty}</td>
                      <td style={{ textAlign: "right" }}>
                        <input
                          className="input"
                          style={{ width: 120, textAlign: "right" }}
                          value={l.unitCostPesos}
                          onChange={(e) => updLine(idx, { unitCostPesos: e.target.value })}
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>{moneyCents(sub)}</td>
                    </tr>
                  );
                })}
                {prodDraft.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ opacity: 0.6, textAlign: "center", padding: 8 }}>
                      La orden no tiene renglones.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} style={{ textAlign: "right", fontWeight: 700 }}>Total factura</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{moneyCents(prodTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      ) : (
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "2fr 1fr" , marginTop: 10}}>
          <input
            className="input"
            placeholder={type === "JV" ? "Detalle (JV)" : "Detalle del servicio"}
            value={svcDesc}
            onChange={(e) => setSvcDesc(e.target.value)}
          />
          <input
            className="input"
            placeholder="Importe (ARS)"
            value={svcAmount}
            onChange={(e) => setSvcAmount(e.target.value)}
            style={{ textAlign: "right" }}
          />
          <div />
          <div style={{ textAlign: "right", fontWeight: 700, alignSelf: "center" }}>
            Total: {moneyCents(svcTotal)}
          </div>
        </div>
      )}

      {msg && (
        <div
          style={{
            marginTop: 10,
            padding: "8px 10px",
            borderRadius: 8,
            border: "1px solid #666",
            color: msg.includes("éxito") ? "#10b981" : "#ef4444",
          }}
        >
          {msg}
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        <button className="btn btn-primary" onClick={submit} disabled={busy}>
          {busy ? "Creando..." : "Crear factura"}
        </button>
      </div>
    </section>
  );
}
