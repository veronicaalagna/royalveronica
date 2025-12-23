"use client";

import { useEffect, useMemo, useState } from "react";

/* ===== Utils aisladas (no chocan con tu página) ===== */
const $money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

const $safeJson = async (res: Response) => {
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    const msg = txt && txt.length < 300 ? txt : `HTTP ${res.status} ${res.statusText}`;
    throw new Error(msg || "Error de red");
  }
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("La API devolvió un cuerpo no-JSON");
  }
};

/* ===== Types locales ===== */
type PM = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";

type Order = {
  id: string;
  code: string;
  createdAt?: string;
  paymentMode: PM;
  discount?: number;      // PESOS
  downPayment?: number;   // PESOS
  coinpayAdvance?: number;// PESOS
  financingPlan?: { id: string; installments: number; interestBps: number } | null;
  items: { productId: string; qty: number; unitPrice: number }[];
};

type SupplierInvoiceItem = { qty: number; unitCostCents: number };
type SupplierInvoice = {
  id: string;
  orderId: string;
  kind: "PROD" | "SERVICE" | "JV";
  amountNet?: number | null; // centavos
  vatPct?: number | null;
  items?: SupplierInvoiceItem[];
};

type BankCredit = { id: string; orderId: string; amount: number };

/* ===== Cálculos ===== */
const $orderSubtotal = (o: Order) =>
  (o.items || []).reduce((a, it) => a + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);

const $financedPrincipal = (o: Order) => {
  const sub = $orderSubtotal(o);
  const discount = Number(o.discount || 0);
  const down = Number(o.downPayment || 0);
  const coin = Number(o.coinpayAdvance || 0);
  return Math.max(0, sub - discount - down - coin);
};

const $customerInterest = (o: Order) => {
  // Interés cobrado al cliente (excluye CASH y BANK_FIN)
  if (o.paymentMode === "BANK_FIN" || o.paymentMode === "CASH") return 0;
  const bps = Number(o.financingPlan?.interestBps || 0);
  const principal = $financedPrincipal(o);
  return Math.round(principal * (bps / 10000));
};

const $shouldAccreditByBank = (o: Order) => {
  if (o.paymentMode !== "CARD") return 0;
  const bps = Number(o.financingPlan?.interestBps || 0);
  const principal = $financedPrincipal(o);
  return Math.round(principal * (1 + bps / 10000));
};

const $supplierInvoiceTotalPesos = (inv: SupplierInvoice) => {
  const vatPct = Number(inv.vatPct ?? 0);
  if (inv.kind === "PROD") {
    const baseCents =
      inv.items?.reduce(
        (a, it) => a + Number(it.qty || 0) * Number(it.unitCostCents || 0),
        0
      ) ?? 0;
    const totalCents = Math.round(baseCents * (1 + vatPct / 100));
    return totalCents / 100;
  }
  const net = Number(inv.amountNet || 0);
  const totalCents = inv.kind === "SERVICE" ? Math.round(net * (1 + vatPct / 100)) : net;
  return totalCents / 100;
};

/* ====== Componente embebible ====== */
export default function ReportsExtras() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [bankCredits, setBankCredits] = useState<BankCredit[]>([]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        // Órdenes
        const list = await $safeJson(await fetch("/api/orders?all=1", { cache: "no-store" }));
        const arr = Array.isArray(list) ? list : (list as any)?.items || [];
        const hasItems = arr.some((o: any) => Array.isArray(o?.items) && o.items.length);
        const hasPlan = arr.some((o: any) => o?.financingPlan);

        let fullOrders: Order[] = [];
        if (hasItems && hasPlan) {
          fullOrders = arr.map((o: any) => ({
            id: String(o.id),
            code: String(o.code),
            createdAt: o.createdAt,
            paymentMode: o.paymentMode as PM,
            discount: Number(o.discount || 0),
            downPayment: Number(o.downPayment || 0),
            coinpayAdvance: Number(o.coinpayAdvance || 0),
            financingPlan: o.financingPlan
              ? {
                  id: String(o.financingPlan.id),
                  installments: Number(o.financingPlan.installments || 0),
                  interestBps: Number(o.financingPlan.interestBps || 0),
                }
              : null,
            items: (o.items || []).map((it: any) => ({
              productId: String(it.productId),
              qty: Number(it.qty || 0),
              unitPrice: Number(it.unitPrice || 0),
            })),
          }));
        } else {
          fullOrders = await Promise.all(
            arr.map(async (o: any) => {
              const det = await $safeJson(await fetch(`/api/orders/${o.id}`, { cache: "no-store" }));
              const src = (det as any)?.order ?? det;
              return {
                id: String(src.id),
                code: String(src.code),
                createdAt: src.createdAt,
                paymentMode: src.paymentMode as PM,
                discount: Number(src.discount || 0),
                downPayment: Number(src.downPayment || 0),
                coinpayAdvance: Number(src.coinpayAdvance || 0),
                financingPlan: src.financingPlan
                  ? {
                      id: String(src.financingPlan.id),
                      installments: Number(src.financingPlan.installments || 0),
                      interestBps: Number(src.financingPlan.interestBps || 0),
                    }
                  : null,
                items: (src.items || []).map((it: any) => ({
                  productId: String(it.productId),
                  qty: Number(it.qty || 0),
                  unitPrice: Number(it.unitPrice || 0),
                })),
              } as Order;
            })
          );
        }
        setOrders(fullOrders);

        // Facturas proveedor
        const invRes = await $safeJson(await fetch("/api/supplier-invoices?all=1", { cache: "no-store" }));
        const invArr = Array.isArray(invRes) ? invRes : (invRes as any)?.items || [];
        setInvoices(
          invArr.map((inv: any) => ({
            id: String(inv.id),
            orderId: String(inv.orderId),
            kind: (inv.kind || "PROD") as "PROD" | "SERVICE" | "JV",
            amountNet: inv.amountNet ?? null,
            vatPct: inv.vatPct ?? null,
            items: (inv.items || []).map((it: any) => ({
              qty: Number(it.qty || 0),
              unitCostCents: Number(it.unitCostCents || 0),
            })),
          }))
        );

        // Acreditaciones banco (opcional)
        let credits: BankCredit[] = [];
        try {
          const bcRes = await $safeJson(await fetch("/api/bank-credits?all=1", { cache: "no-store" }));
          const bcArr = Array.isArray(bcRes) ? bcRes : (bcRes as any)?.items || [];
          credits = bcArr.map((x: any) => ({
            id: String(x.id),
            orderId: String(x.orderId),
            amount: Number(x.amount || 0),
          }));
        } catch {
          credits = [];
        }
        setBankCredits(credits);
      } catch (e: any) {
        setErr(e?.message || "No se pudieron cargar los datos");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* Aggregations */
  const creditsByOrder = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of bankCredits) {
      m.set(c.orderId, (m.get(c.orderId) || 0) + Number(c.amount || 0));
    }
    return m;
  }, [bankCredits]);

  const invsByOrder = useMemo(() => {
    const m = new Map<string, SupplierInvoice[]>();
    for (const inv of invoices) {
      if (!m.has(inv.orderId)) m.set(inv.orderId, []);
      m.get(inv.orderId)!.push(inv);
    }
    return m;
  }, [invoices]);

  const metricsByOrder = useMemo(() => {
    return orders.map((o) => {
      const invs = invsByOrder.get(o.id) || [];
      const facturas = invs.reduce((a, inv) => a + $supplierInvoiceTotalPesos(inv), 0);

      const interesCliente = $customerInterest(o); // CARD/OWN_FIN
      const deberiaAcreditar = $shouldAccreditByBank(o); // sólo CARD
      const acreditado = Number(creditsByOrder.get(o.id) || 0);
      const interesBanco = o.paymentMode === "CARD" ? Math.max(0, deberiaAcreditar - acreditado) : 0;

      return {
        orderId: o.id,
        code: o.code,
        paymentMode: o.paymentMode,
        facturas,
        interesCliente,
        interesBanco,
      };
    });
  }, [orders, invsByOrder, creditsByOrder]);

  const totals = useMemo(
    () =>
      metricsByOrder.reduce(
        (acc, r) => {
          acc.facturas += r.facturas;
          acc.interesCliente += r.interesCliente;
          acc.interesBanco += r.interesBanco;
          return acc;
        },
        { facturas: 0, interesCliente: 0, interesBanco: 0 }
      ),
    [metricsByOrder]
  );

  /* UI compacto y aislado */
  const wrap: React.CSSProperties = { display: "grid", gap: 10, marginTop: 12 };
  const card: React.CSSProperties = {
    background: "#0f172a",
    border: "1px solid #1f2937",
    borderRadius: 12,
    padding: 12,
    display: "grid",
    gap: 8,
  };
  const row: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" };
  const th: React.CSSProperties = { textAlign: "left", fontWeight: 700, fontSize: 12, opacity: 0.9, padding: "6px 4px" };
  const td: React.CSSProperties = { padding: "6px 4px", fontSize: 13, borderTop: "1px solid #1f2937" };

  if (loading) return <div style={card}>Cargando métricas…</div>;
  if (err) return <div style={{ ...card, background: "#1f2937", color: "#fecaca" }}>{err}</div>;

  return (
    <div style={wrap}>
      {/* Totales extra */}
      <section style={card}>
        <div style={row}>
          <div>Facturas a proveedores</div>
          <strong>{$money(totals.facturas)}</strong>
        </div>
        <div style={row}>
          <div>Intereses cobrados a clientes (CARD/OWN_FIN)</div>
          <strong>{$money(totals.interesCliente)}</strong>
        </div>
        <div style={row}>
          <div>Intereses pagados al banco (tarjeta)</div>
          <strong>{$money(totals.interesBanco)}</strong>
        </div>
      </section>

      {/* Detalle por orden */}
      <section style={card}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Detalle por orden</div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={th}>Orden</th>
                <th style={th}>Modo</th>
                <th style={th}>Facturas</th>
                <th style={th}>Int. cliente</th>
                <th style={th}>Int. banco</th>
              </tr>
            </thead>
            <tbody>
              {metricsByOrder.map((r) => (
                <tr key={r.orderId}>
                  <td style={td}>{r.code}</td>
                  <td style={td}>{r.paymentMode}</td>
                  <td style={td}>{$money(r.facturas)}</td>
                  <td style={td}>{$money(r.interesCliente)}</td>
                  <td style={td}>{$money(r.interesBanco)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
