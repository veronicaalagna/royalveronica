"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

/* =================== ENDPOINTS =================== */
const API_ROUTES = {
  supplier: (id: string) => `/api/suppliers/${id}`,
  ordersBySupplier: (id: string) => `/api/orders?supplierId=${id}`,
  orderDetail: (orderId: string) => `/api/orders/${orderId}`,
  supplierPaymentsList: (supplierId: string) =>
    `/api/supplier-payments?supplierId=${supplierId}`,
  supplierPaymentsCRUD: (id?: string) =>
    id ? `/api/supplier-payments/${id}` : `/api/supplier-payments`,
  supplierInvoicesList: (supplierId: string) =>
    `/api/supplier-invoices?supplierId=${supplierId}`,
  supplierInvoicesCRUD: (id?: string) =>
    id ? `/api/supplier-invoices/${id}` : `/api/supplier-invoices`,
  productsList: `/api/products`,
};

/* =================== UTILS =================== */
const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

async function safeJson(res: Response) {
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    const msg =
      txt && txt.length < 300 ? txt : `HTTP ${res.status} ${res.statusText}`;
    throw new Error(msg || "Error de red");
  }
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("La API devolvió un cuerpo no-JSON");
  }
}

/* =================== TYPES =================== */
type PM = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";

type Supplier = {
  id: string;
  name: string;
  cuit?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
};

type OrderLite = {
  id: string;
  code: string;
  createdAt?: string;
  client?: { id: string; fullName: string } | null;
  paymentMode?: PM | null;
  coinpayAdvance?: number; // PESOS
  discount?: number;       // PESOS
  downPayment?: number;    // PESOS
};

type SupplierPayment = {
  id: string;
  orderId?: string | null;
  amountCents: number; // CENTAVOS
  note?: string | null;
  createdAt?: string;
};

type SupplierInvoiceItem = {
  id?: string;
  productId?: string | null;
  qty: number;
  unitCostCents: number; // CENTAVOS
  product?: { id: string; name: string; costNoVat?: number } | null;
};

type SupplierInvoice = {
  id: string;
  orderId: string;
  kind: "PROD" | "SERVICE" | "JV";
  amountNet?: number | null; // CENTAVOS (SERVICE/JV)
  vatPct?: number | null; // 0..27
  createdAt?: string;
  items?: SupplierInvoiceItem[];
};

function supplierInvoiceTotalPesos(inv: SupplierInvoice): number {
  const vatPct = Number(inv.vatPct ?? 0);
  if (inv.kind === "PROD") {
    const base =
      inv.items?.reduce(
        (a, it) => a + Number(it.qty || 0) * Number(it.unitCostCents || 0),
        0
      ) ?? 0;
    const totalCents = Math.round(base * (1 + vatPct / 100));
    return totalCents / 100;
  }
  const net = Number(inv.amountNet || 0);
  const totalCents =
    inv.kind === "SERVICE" ? Math.round(net * (1 + vatPct / 100)) : net;
  return totalCents / 100;
}

/* =================== Estilos (única definición) =================== */
const page: React.CSSProperties = {
  padding: 10,
  maxWidth: 520,
  margin: "0 auto",
  color: "#e5e7eb",
  background: "#0b1120",
  minHeight: "100vh",
};
const card: React.CSSProperties = {
  background: "#0f172a",
  border: "1px solid #1f2937",
  borderRadius: 12,
  padding: 12,
  display: "grid",
  gap: 8,
};
const row: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 8,
};
const subrow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 8,
  fontSize: 14,
};
const tag: React.CSSProperties = {
  fontSize: 12,
  padding: "2px 8px",
  borderRadius: 999,
  background: "#1f2937",
};
const btn = (bg: string): React.CSSProperties => ({
  background: bg,
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "8px 10px",
  fontSize: 13,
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
const hr: React.CSSProperties = { border: 0, borderTop: "1px solid #1f2937", margin: "8px 0" };

/* =================== PAGE =================== */
export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [orders, setOrders] = useState<OrderLite[]>([]);
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [bankAdvanceByOrder, setBankAdvanceByOrder] = useState<Map<string, number>>(new Map());

  // ---- Modales
  const [depositModal, setDepositModal] = useState<{
    open: boolean;
    editId?: string | null;
    orderId?: string;
    amountPesos: string;
    note: string;
  }>({ open: false, amountPesos: "", note: "Depósito" });

  const [refundModal, setRefundModal] = useState<{
    open: boolean;
    orderId?: string;
    amountPesos: string;
    note: string;
  }>({ open: false, amountPesos: "", note: "Reintegro" });

  const [invoiceModal, setInvoiceModal] = useState<{
    open: boolean;
    editId?: string | null;
    orderId?: string;
    kind: "PROD" | "SERVICE" | "JV";
    vatPct: number;
    amountPesos: string;
    items: SupplierInvoiceItem[];
    loadingItems?: boolean;
  }>({
    open: false,
    kind: "PROD",
    vatPct: 21,
    amountPesos: "",
    items: [],
    loadingItems: false,
  });

  /* ---------- Carga principal ---------- */
  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        // Proveedor
        const sJ = await safeJson(await fetch(API_ROUTES.supplier(id), { cache: "no-store" }));
        setSupplier(sJ as Supplier);

        // Órdenes del proveedor
        const oJ = await safeJson(await fetch(API_ROUTES.ordersBySupplier(id), { cache: "no-store" }));
        const arrOrders = Array.isArray(oJ) ? oJ : (oJ as any)?.items || [];
        const ords: OrderLite[] = arrOrders.map((o: any) => ({
          id: String(o.id),
          code: String(o.code),
          createdAt: o.createdAt,
          client: o.client ? { id: String(o.client.id), fullName: String(o.client.fullName) } : null,
          paymentMode: o.paymentMode || null,
          coinpayAdvance: Number(o.coinpayAdvance || 0),
          discount: Number(o.discount || 0),
          downPayment: Number(o.downPayment || 0),
        }));
        setOrders(ords);

        // Depósitos (filtrando coinpay/anticipos)
        const pJ = await safeJson(await fetch(API_ROUTES.supplierPaymentsList(id), { cache: "no-store" }));
        const arrPays = Array.isArray(pJ) ? pJ : (pJ as any)?.items || [];
        const filteredPays = arrPays.filter((p: any) => {
          const note = String(p.note || "").toLowerCase();
          const isCoinpayish = note.includes("coinpay") || note.includes("anticipo") || note.includes("adelanto");
          return !isCoinpayish;
        });
        setPayments(
          filteredPays.map((p: any) => ({
            id: String(p.id),
            orderId: p.orderId ? String(p.orderId) : null,
            amountCents: Number(p.amount ?? p.amountCents ?? 0),
            note: p.note ?? null,
            createdAt: p.createdAt,
          }))
        );

        // Facturas
        const iJ = await safeJson(await fetch(API_ROUTES.supplierInvoicesList(id), { cache: "no-store" }));
        const arrInv = Array.isArray(iJ) ? iJ : (iJ as any)?.items || [];
        setInvoices(
          arrInv.map((inv: any) => ({
            id: String(inv.id),
            orderId: String(inv.orderId),
            kind: (inv.kind || "PROD") as "PROD" | "SERVICE" | "JV",
            amountNet: inv.amountNet ?? null,
            vatPct: inv.vatPct ?? null,
            createdAt: inv.createdAt,
            items: (inv.items || []).map((it: any) => ({
              id: String(it.id),
              productId: it.productId ?? null,
              qty: Number(it.qty || 0),
              unitCostCents: Number(it.unitCostCents || 0),
              product: it.product
                ? {
                    id: String(it.product.id),
                    name: String(it.product.name),
                    costNoVat: Number(it.product.costNoVat || 0),
                  }
                : null,
            })),
          }))
        );

        // Adelanto de empresa (BANK_FIN) = SUMA DE CUOTAS a partir del IMPORTE A FINANCIAR REAL
        const bfOrders = ords.filter((o) => o.paymentMode === "BANK_FIN");
        if (bfOrders.length > 0) {
          const entries = await Promise.all(
            bfOrders.map(async (o) => {
              try {
                const j = await safeJson(await fetch(API_ROUTES.orderDetail(o.id), { cache: "no-store" }));

                const rawAmountToFinance =
                  (j as any)?.amountToFinance ??
                  (j as any)?.order?.amountToFinance ??
                  (j as any)?.financedPrincipal ??
                  (j as any)?.order?.financedPrincipal ??
                  (j as any)?.receivable?.principalCents ??
                  (j as any)?.receivable?.principal ??
                  (j as any)?.receivable?.amountCents ??
                  (j as any)?.pendingAmount ??
                  (j as any)?.toFinance ??
                  null;

                const items =
                  (j as any)?.items ??
                  (j as any)?.order?.items ??
                  (j as any)?.data?.items ??
                  [];
                const discount =
                  Number((j as any)?.discount ?? (j as any)?.order?.discount ?? 0) || Number(o.discount || 0) || 0;
                const downPayment =
                  Number((j as any)?.downPayment ?? (j as any)?.order?.downPayment ?? 0) || Number(o.downPayment || 0) || 0;
                const coinpayAdvance =
                  Number((j as any)?.coinpayAdvance ?? (j as any)?.order?.coinpayAdvance ?? 0) || Number(o.coinpayAdvance || 0) || 0;

                const fp =
                  (j as any)?.financingPlan ??
                  (j as any)?.order?.financingPlan ??
                  (j as any)?.data?.financingPlan ??
                  null;
                const interestBps = Number(fp?.interestBps ?? 0);

                const subtotal = (Array.isArray(items) ? items : []).reduce(
                  (a: number, it: any) => a + Number(it.qty || 0) * Number(it.unitPrice || it.price || 0),
                  0
                );

                let principalPesos: number | null = null;
                if (rawAmountToFinance != null) {
                  const n = Number(rawAmountToFinance);
                  principalPesos = n > 1_000_000 ? Math.round(n) / 100 : n;
                }
                if (principalPesos == null || Number.isNaN(principalPesos)) {
                  principalPesos = Math.max(0, subtotal - discount - downPayment - coinpayAdvance);
                }

                const totalInstallments = Math.round(principalPesos * (1 + interestBps / 10000)); // PESOS
                return [o.id, totalInstallments] as const;
              } catch {
                return [o.id, 0] as const;
              }
            })
          );
          setBankAdvanceByOrder(new Map(entries));
        } else {
          setBankAdvanceByOrder(new Map());
        }
      } catch (e: any) {
        setErr(e?.message || "No se pudo cargar la información");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  /* ---------- Agrupadores ---------- */
  const paysByOrder = useMemo(() => {
    const m = new Map<string, SupplierPayment[]>();
    for (const p of payments) {
      const key = String(p.orderId || "NO_ORDER");
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(p);
    }
    return m;
  }, [payments]);

  const invsByOrder = useMemo(() => {
    const m = new Map<string, SupplierInvoice[]>();
    for (const inv of invoices) {
      const key = String(inv.orderId);
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(inv);
    }
    return m;
  }, [invoices]);

  function supplierInvoiceTotalPesosState(inv: SupplierInvoice): number {
    return supplierInvoiceTotalPesos(inv);
  }

  function orderTotals(o: OrderLite) {
    const invs = invsByOrder.get(o.id) || [];
    const pays = paysByOrder.get(o.id) || [];
    const totalFacturas = invs.reduce((a, inv) => a + supplierInvoiceTotalPesosState(inv), 0); // PESOS
    const totalDepositos = pays.reduce((a, p) => a + Number(p.amountCents || 0) / 100, 0); // PESOS
    const coinpay = Number(o.coinpayAdvance || 0); // PESOS
    const bankAdvance = o.paymentMode === "BANK_FIN" ? Number(bankAdvanceByOrder.get(o.id) || 0) : 0;
    const saldo = totalFacturas - coinpay - totalDepositos - bankAdvance;
    return { totalFacturas, totalDepositos, coinpay, bankAdvance, saldo };
  }

  const supplierBalance = useMemo(
    () => orders.reduce((acc, o) => acc + orderTotals(o).saldo, 0),
    [orders, paysByOrder, invsByOrder, bankAdvanceByOrder]
  );

  /* =================== Acciones (depósitos / reintegros / facturas) =================== */
  function openDeposit(orderId: string, edit?: SupplierPayment) {
    setDepositModal({
      open: true,
      editId: edit?.id ?? null,
      orderId,
      amountPesos:
        edit?.amountCents !== undefined
          ? String(Math.round(Number(edit.amountCents) / 100))
          : "",
      note: edit?.note ?? "Depósito",
    });
  }
  function closeDeposit() {
    setDepositModal((s) => ({ ...s, open: false }));
  }
  async function saveDeposit() {
    if (!depositModal.orderId) return;
    const pesos = Number(depositModal.amountPesos || 0);
    const body = {
      orderId: depositModal.orderId,
      supplierId: id,
      amount: Math.round(pesos * 100), // centavos
      note: depositModal.note || null,
    };
    const url = API_ROUTES.supplierPaymentsCRUD(depositModal.editId || undefined);
    const method = depositModal.editId ? "PUT" : "POST";
    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    try {
      await safeJson(r);
    } catch (e: any) {
      alert(e?.message || "No se pudo guardar el depósito");
      return;
    }
    closeDeposit();
    await reloadLight();
  }
  async function deleteDeposit(idDel: string) {
    if (!confirm("¿Eliminar depósito?")) return;
    const r = await fetch(API_ROUTES.supplierPaymentsCRUD(idDel), { method: "DELETE" });
    try {
      await safeJson(r);
    } catch (e: any) {
      alert(e?.message || "No se pudo eliminar el depósito");
      return;
    }
    await reloadLight();
  }

  function openRefund(orderId: string) {
    setRefundModal({ open: true, orderId, amountPesos: "", note: "Reintegro" });
  }
  function closeRefund() {
    setRefundModal((s) => ({ ...s, open: false }));
  }
  async function saveRefund() {
    if (!refundModal.orderId) return;
    const pesos = Number(refundModal.amountPesos || 0);
    const body = {
      orderId: refundModal.orderId,
      supplierId: id,
      amount: Math.round(pesos * -100), // NEGATIVO -> reintegro
      note: refundModal.note || "Reintegro",
    };
    const r = await fetch(API_ROUTES.supplierPaymentsCRUD(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    try {
      await safeJson(r);
    } catch (e: any) {
      alert(e?.message || "No se pudo registrar el reintegro");
      return;
    }
    closeRefund();
    await reloadLight();
  }

  async function fetchProductsMap(): Promise<Map<string, { name: string; costNoVat: number }>> {
    const r = await fetch(API_ROUTES.productsList, { cache: "no-store" });
    const j = await safeJson(r);
    const arr = Array.isArray(j) ? j : (j as any)?.items || (j as any)?.data || [];
    const map = new Map<string, { name: string; costNoVat: number }>();
    for (const p of arr) {
      const id = String(p.id);
      const name = String(p.name ?? "Producto");
      const costNoVat = Number(p.costNoVat ?? 0);
      map.set(id, { name, costNoVat });
    }
    return map;
  }

  async function openInvoice(orderId: string, edit?: SupplierInvoice) {
    if (edit) {
      setInvoiceModal({
        open: true,
        editId: edit.id,
        orderId,
        kind: edit.kind,
        vatPct: Number(edit.vatPct ?? (edit.kind === "JV" ? 0 : 21)),
        amountPesos:
          edit.kind === "PROD" ? "" : String(Math.round(Number(edit.amountNet || 0) / 100)),
        items:
          edit.kind === "PROD"
            ? (edit.items || []).map((it) => ({
                ...it,
                unitCostCents: Number(it.unitCostCents || 0),
              }))
            : [],
      });
      return;
    }

    // Nueva factura PROD → traer ítems de la orden (y completar costo desde /api/products si falta)
    setInvoiceModal({
      open: true,
      editId: null,
      orderId,
      kind: "PROD",
      vatPct: 21,
      amountPesos: "",
      items: [],
      loadingItems: true,
    });

    try {
      const r = await fetch(API_ROUTES.orderDetail(orderId), { cache: "no-store" });
      const j = await safeJson(r);
      const src =
        (j as any)?.items ??
        (j as any)?.order?.items ??
        (j as any)?.data?.items ??
        [];

      const prelim: SupplierInvoiceItem[] = (Array.isArray(src) ? src : []).map(
        (it: any) => ({
          productId: it.productId || (it.product?.id ?? null),
          qty: Number(it.qty || 1),
          unitCostCents:
            it.product?.costNoVat != null
              ? Math.round(Number(it.product.costNoVat) * 100)
              : 0,
          product: it.product
            ? {
                id: String(it.product.id),
                name: String(it.product.name),
                costNoVat: Number(it.product.costNoVat || 0),
              }
            : it.productId
            ? { id: String(it.productId), name: String(it.productId), costNoVat: 0 }
            : null,
        })
      );

      const needsLookup = prelim.some(
        (it) => !it.unitCostCents || it.unitCostCents <= 0
      );
      let enriched = prelim;

      if (needsLookup) {
        const pmap = await fetchProductsMap();
        enriched = prelim.map((it) => {
          if (it.unitCostCents > 0) return it;
          const pid = String(it.productId || "");
          const found = pid ? pmap.get(pid) : undefined;
          const costNoVat = Number(found?.costNoVat || 0);
          const name = found?.name || it.product?.name || pid || "Producto";
          return {
            ...it,
            unitCostCents: Math.round(costNoVat * 100),
            product: {
              id: pid || (it.product?.id ?? ""),
              name,
              costNoVat,
            },
          };
        });
      }

      setInvoiceModal((s) => ({ ...s, items: enriched, loadingItems: false }));
    } catch (e) {
      setInvoiceModal((s) => ({ ...s, items: [], loadingItems: false }));
      alert("No se pudieron cargar los ítems de la orden");
    }
  }

  function closeInvoice() {
    setInvoiceModal((s) => ({ ...s, open: false }));
  }

  async function saveInvoice() {
    if (!invoiceModal.orderId) return;

    const isEdit = Boolean(invoiceModal.editId);
    const url = API_ROUTES.supplierInvoicesCRUD(invoiceModal.editId || undefined);
    const method = isEdit ? "PUT" : "POST";

    const body: any = {
      supplierId: id,
      orderId: invoiceModal.orderId,
      kind: invoiceModal.kind,
    };

    if (invoiceModal.kind === "PROD") {
      body.vatPct = Number(invoiceModal.vatPct || 0);
      body.items = invoiceModal.items.map((it) => ({
        productId: it.productId || null,
        qty: Number(it.qty || 1),
        unitCostCents: Math.round(Number(it.unitCostCents || 0)), // centavos
      }));
    } else if (invoiceModal.kind === "SERVICE") {
      body.vatPct = Number(invoiceModal.vatPct || 0);
      body.amountNet = Math.round(Number(invoiceModal.amountPesos || 0) * 100);
    } else {
      body.vatPct = 0;
      body.amountNet = Math.round(Number(invoiceModal.amountPesos || 0) * 100);
    }

    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    try {
      await safeJson(r);
    } catch (e: any) {
      alert(e?.message || "No se pudo guardar la factura");
      return;
    }
    closeInvoice();
    await reloadLight();
  }

  async function deleteInvoice(idDel: string) {
    if (!confirm("¿Eliminar factura?")) return;
    const r = await fetch(API_ROUTES.supplierInvoicesCRUD(idDel), { method: "DELETE" });
    try {
      await safeJson(r);
    } catch (e: any) {
      alert(e?.message || "No se pudo eliminar la factura");
      return;
    }
    await reloadLight();
  }

  /* ---------- Recargas livianas (no re-calculo BF) ---------- */
  async function reloadLight() {
    try {
      const [pJ, iJ] = await Promise.all([
        safeJson(await fetch(API_ROUTES.supplierPaymentsList(id), { cache: "no-store" })),
        safeJson(await fetch(API_ROUTES.supplierInvoicesList(id), { cache: "no-store" })),
      ]);

      const arrPays = Array.isArray(pJ) ? pJ : (pJ as any)?.items || [];
      const filteredPays = arrPays.filter((p: any) => {
        const note = String(p.note || "").toLowerCase();
        const isCoinpayish = note.includes("coinpay") || note.includes("anticipo") || note.includes("adelanto");
        return !isCoinpayish;
      });
      setPayments(
        filteredPays.map((p: any) => ({
          id: String(p.id),
          orderId: p.orderId ? String(p.orderId) : null,
          amountCents: Number(p.amount ?? p.amountCents ?? 0),
          note: p.note ?? null,
          createdAt: p.createdAt,
        }))
      );

      const arrInv = Array.isArray(iJ) ? iJ : (iJ as any)?.items || [];
      setInvoices(
        arrInv.map((inv: any) => ({
          id: String(inv.id),
          orderId: String(inv.orderId),
          kind: (inv.kind || "PROD") as "PROD" | "SERVICE" | "JV",
          amountNet: inv.amountNet ?? null,
          vatPct: inv.vatPct ?? null,
          createdAt: inv.createdAt,
          items: (inv.items || []).map((it: any) => ({
            id: String(it.id),
            productId: it.productId ?? null,
            qty: Number(it.qty || 0),
            unitCostCents: Number(it.unitCostCents || 0),
            product: it.product
              ? {
                  id: String(it.product.id),
                  name: String(it.product.name),
                  costNoVat: Number(it.product.costNoVat || 0),
                }
              : null,
          })),
        }))
      );
    } catch {
      // silencioso
    }
  }

  /* =================== Render =================== */
  if (loading) return <main style={page}>Cargando proveedor...</main>;
  if (err) {
    return (
      <main style={page}>
        <div
          style={{
            background: "#1f2937",
            color: "#fecaca",
            border: "1px solid #7f1d1d",
            padding: 10,
            borderRadius: 8,
          }}
        >
          {err}
        </div>
      </main>
    );
  }
  if (!supplier) return <main style={page}>Proveedor no encontrado.</main>;

  return (
    <main style={page}>
      {/* Header proveedor */}
      <section style={{ ...card, gap: 6, marginBottom: 12 }}>
        <div style={row}>
          <div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>Proveedor</div>
            <h1 style={{ fontSize: 18, fontWeight: 800 }}>{supplier.name}</h1>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, opacity: 0.8 }}>Saldo</div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{money(supplierBalance)}</div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 2, fontSize: 14 }}>
          <div>CUIT: <strong>{supplier.cuit || "—"}</strong></div>
          <div>Banco: <strong>{supplier.bankName || "—"}</strong></div>
          <div>Cuenta: <strong>{supplier.bankAccount || "—"}</strong></div>
        </div>
      </section>

      {/* Órdenes */}
      <div style={{ display: "grid", gap: 10 }}>
        {orders.map((o) => {
          const invs = invoices.filter((x) => x.orderId === o.id);
          const pays = payments.filter((x) => x.orderId === o.id);
          const { totalFacturas, totalDepositos, coinpay, bankAdvance, saldo } = orderTotals(o);

          return (
            <section key={o.id} style={card}>
              <div style={row}>
                <div style={{ fontWeight: 700 }}>
                  Orden: <span style={{ opacity: 0.9 }}>{o.code}</span>
                </div>
                <div style={tag}>{o.paymentMode || "—"}</div>
              </div>

              <div style={{ display: "grid", gap: 2 }}>
                <div style={subrow}>
                  <span>Cliente</span>
                  <strong>{o.client?.fullName || "—"}</strong>
                </div>
                <div style={subrow}>
                  <span>Facturas (IVA incl.)</span>
                  <strong>{money(totalFacturas)}</strong>
                </div>
                <div style={subrow}>
                  <span>Coinpay</span>
                  <strong>{money(coinpay)}</strong>
                </div>
                {o.paymentMode === "BANK_FIN" && (
                  <div style={subrow}>
                    <span>Adelanto empresa</span>
                    <strong>{money(bankAdvance)}</strong>
                  </div>
                )}
                <div style={subrow}>
                  <span>Depósitos</span>
                  <strong>{money(totalDepositos)}</strong>
                </div>
                <div style={{ ...subrow, fontWeight: 800 }}>
                  <span>Saldo</span>
                  <span>{money(saldo)}</span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                <button style={btn("#2563eb")} onClick={() => openInvoice(o.id)}>Facturar</button>
                <button style={btn("#16a34a")} onClick={() => openDeposit(o.id)}>Depositar</button>
                <button style={btn("#0ea5e9")} onClick={() => openRefund(o.id)}>Reintegrar</button>
              </div>

              {/* Facturas */}
              {invs.length > 0 && (
                <>
                  <hr style={hr} />
                  <div style={{ fontWeight: 700 }}>Facturas</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {invs.map((inv) => {
                      const total = supplierInvoiceTotalPesos(inv);
                      const base =
                        inv.kind === "PROD"
                          ? (inv.items || []).reduce(
                              (a, it) => a + (Number(it.qty || 0) * Number(it.unitCostCents || 0)) / 100,
                              0
                            )
                          : Number(inv.amountNet || 0) / 100;

                      return (
                        <div
                          key={inv.id}
                          style={{
                            background: "#0b1220",
                            border: "1px solid #1f2937",
                            borderRadius: 8,
                            padding: 8,
                            display: "grid",
                            gap: 6,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                            <div>
                              <div style={{ fontSize: 12, opacity: 0.8 }}>
                                {inv.kind} {typeof inv.vatPct === "number" ? `(IVA ${inv.vatPct}%)` : ""}
                              </div>
                              <div style={{ fontSize: 12, opacity: 0.8 }}>
                                Base: <strong>{money(base)}</strong>
                              </div>
                              <div style={{ fontWeight: 700 }}>{money(total)}</div>
                            </div>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button style={btnGhost} onClick={() => openInvoice(o.id, inv)}>Editar</button>
                              <button style={btn("#dc2626")} onClick={() => deleteInvoice(inv.id)}>Eliminar</button>
                            </div>
                          </div>

                          {inv.kind === "PROD" && inv.items && inv.items.length > 0 && (
                            <div style={{ fontSize: 12, opacity: 0.9 }}>
                              {inv.items.length} ítem(s):
                              <ul style={{ margin: "6px 0 0 16px" }}>
                                {inv.items.map((it, i) => (
                                  <li key={i}>
                                    {it.product?.name || it.productId || "Producto"} — qty {it.qty} @ {money((it.unitCostCents || 0) / 100)}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Depósitos (y reintegros como negativos) */}
              {pays.length > 0 && (
                <>
                  <hr style={hr} />
                  <div style={{ fontWeight: 700 }}>Depósitos</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {pays.map((p) => (
                      <div
                        key={p.id}
                        style={{
                          background: "#0b1220",
                          border: "1px solid #1f2937",
                          borderRadius: 8,
                          padding: 8,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 12, opacity: 0.8 }}>{p.note || "Depósito"}</div>
                          <div
                            style={{
                              fontWeight: 700,
                              color: Number(p.amountCents || 0) < 0 ? "#60a5fa" : "#e5e7eb",
                            }}
                          >
                            {money(Number(p.amountCents || 0) / 100)}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button style={btnGhost} onClick={() => openDeposit(o.id, p)}>Editar</button>
                          <button style={btn("#dc2626")} onClick={() => deleteDeposit(p.id)}>Eliminar</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>

      {/* ====== MODALES ====== */}
      {/* Depósito */}
      {depositModal.open && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", padding: 12 }}
          onClick={closeDeposit}
        >
          <div style={{ ...card, width: "100%", maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontWeight: 800 }}>Depósito a proveedor</div>
            <label style={{ display: "grid", gap: 6 }}>
              Monto (ARS)
              <input style={input} type="number" step={1} value={depositModal.amountPesos} onChange={(e) => setDepositModal((s) => ({ ...s, amountPesos: e.target.value }))} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              Nota
              <input style={input} type="text" value={depositModal.note} onChange={(e) => setDepositModal((s) => ({ ...s, note: e.target.value }))} />
            </label>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button style={btnGhost} onClick={closeDeposit}>Cancelar</button>
              <button style={btn("#16a34a")} onClick={saveDeposit}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* Reintegro */}
      {refundModal.open && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", padding: 12 }}
          onClick={closeRefund}
        >
          <div style={{ ...card, width: "100%", maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontWeight: 800 }}>Reintegro del proveedor</div>
            <label style={{ display: "grid", gap: 6 }}>
              Monto (ARS)
              <input style={input} type="number" step={1} value={refundModal.amountPesos} onChange={(e) => setRefundModal((s) => ({ ...s, amountPesos: e.target.value }))} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              Nota
              <input style={input} type="text" value={refundModal.note} onChange={(e) => setRefundModal((s) => ({ ...s, note: e.target.value }))} />
            </label>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button style={btnGhost} onClick={closeRefund}>Cancelar</button>
              <button style={btn("#0ea5e9")} onClick={saveRefund}>Guardar reintegro</button>
            </div>
          </div>
        </div>
      )}

      {/* Factura */}
      {invoiceModal.open && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", padding: 12 }}
          onClick={closeInvoice}
        >
          <div style={{ ...card, width: "100%", maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontWeight: 800 }}>Factura proveedor</div>

            <label style={{ display: "grid", gap: 6 }}>
              Tipo
              <select style={input} value={invoiceModal.kind} onChange={(e) => setInvoiceModal((s) => ({ ...s, kind: e.target.value as any }))}>
                <option value="PROD">Productos</option>
                <option value="SERVICE">Servicio</option>
                <option value="JV">JV</option>
              </select>
            </label>

            {invoiceModal.kind !== "JV" && (
              <label style={{ display: "grid", gap: 6 }}>
                IVA (%)
                <input style={input} type="number" min={0} max={27} step={1} value={invoiceModal.vatPct} onChange={(e) => setInvoiceModal((s) => ({ ...s, vatPct: Number(e.target.value || 0) }))} />
              </label>
            )}

            {invoiceModal.kind === "PROD" ? (
              invoiceModal.loadingItems ? (
                <div>Cargando ítems de la orden...</div>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {invoiceModal.items.map((it, idx) => (
                    <div key={idx} style={{ background: "#0b1220", border: "1px solid #1f2937", borderRadius: 8, padding: 8, display: "grid", gap: 6 }}>
                      <div style={{ fontWeight: 700 }}>
                        {it.product?.name || it.productId || "Producto"}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <label style={{ display: "grid", gap: 4, flex: 1 }}>
                          Cantidad
                          <input
                            style={input}
                            type="number"
                            min={1}
                            step={1}
                            value={it.qty}
                            onChange={(e) => {
                              const qty = Number(e.target.value || 0);
                              setInvoiceModal((s) => {
                                const copy = [...s.items];
                                copy[idx] = { ...copy[idx], qty };
                                return { ...s, items: copy };
                              });
                            }}
                          />
                        </label>
                        <label style={{ display: "grid", gap: 4, flex: 1 }}>
                          Costo (sin IVA)
                          <input
                            style={input}
                            type="number"
                            step={1}
                            value={Math.round((it.unitCostCents || 0) / 100)}
                            onChange={(e) => {
                              const pesos = Number(e.target.value || 0);
                              setInvoiceModal((s) => {
                                const copy = [...s.items];
                                copy[idx] = { ...copy[idx], unitCostCents: Math.round(pesos * 100) };
                                return { ...s, items: copy };
                              });
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <label style={{ display: "grid", gap: 6 }}>
                Base (sin IVA) — ARS
                <input style={input} type="number" step={1} value={invoiceModal.amountPesos} onChange={(e) => setInvoiceModal((s) => ({ ...s, amountPesos: e.target.value }))} />
              </label>
            )}

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button style={btnGhost} onClick={closeInvoice}>Cancelar</button>
              <button style={btn("#2563eb")} onClick={saveInvoice}>Guardar</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
