import Link from "next/link";
import prisma from "@/lib/prisma";
import BillingClient from "./BillingClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** ===== Tipos (server) ===== **/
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

/** ===== Helpers ===== **/
function supplierInvoiceTotalUnits(inv: any): number {
  const vatPct = Number(inv?.vatPct ?? 0);
  if (inv?.kind === "PROD") {
    const baseCents = (inv?.items || []).reduce(
      (a: number, it: any) => a + Number(it?.qty || 0) * Number(it?.unitCostCents || 0),
      0
    );
    const totalCents = Math.round(baseCents * (1 + vatPct / 100));
    return totalCents / 100;
  }
  const netCents = Number(inv?.amountNet || 0);
  const totalCents = inv?.kind === "SERVICE" ? Math.round(netCents * (1 + vatPct / 100)) : netCents;
  return totalCents / 100;
}

/** ========== Carga server ========== */
async function loadData() {
  // Últimas 60 órdenes
  const orders = await prisma.purchaseOrder.findMany({
    orderBy: { createdAt: "desc" },
    take: 60,
    select: {
      id: true,
      code: true,
      paymentMode: true,
      discount: true,
      downPayment: true,
      coinpayAdvance: true,
      items: { select: { qty: true, unitPrice: true } },
      financingPlan: { select: { interestBps: true } },
      client: { select: { fullName: true } }, // 👈 nombre cliente
    },
  });

  const orderIds = orders.map((o) => o.id);

  // Facturas de proveedor por orden
  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where: { orderId: { in: orderIds } },
    include: { items: { select: { qty: true, unitCostCents: true, product: { select: { name: true } } } } },
  });

  // Map: orderId -> total; y detalle por orden
  const supplierTotalsByOrder = new Map<string, number>();
  const supplierInvsByOrder = new Map<string, SupplierInvLite[]>();

  for (const inv of supplierInvoices) {
    const tot = supplierInvoiceTotalUnits(inv);
    supplierTotalsByOrder.set(inv.orderId, (supplierTotalsByOrder.get(inv.orderId) || 0) + tot);

    const lite: SupplierInvLite = {
      id: inv.id,
      kind: inv.kind,
      vatPct: inv.vatPct ?? null,
      totalUnits: tot,
      items:
        inv.kind === "PROD"
          ? (inv.items || []).map((it) => ({
              qty: Number(it.qty || 0),
              unitCostCents: Number(it.unitCostCents || 0),
              productName: it.product?.name ?? null,
            }))
          : undefined,
    };

    if (!supplierInvsByOrder.has(inv.orderId)) supplierInvsByOrder.set(inv.orderId, []);
    supplierInvsByOrder.get(inv.orderId)!.push(lite);
  }

  const ordersLite: OrderLite[] = orders.map((o) => ({
    id: o.id,
    code: o.code,
    clientName: o.client?.fullName || "—",
    paymentMode: (o.paymentMode as PaymentMode) || null,
    discount: Number(o.discount || 0),
    downPayment: Number(o.downPayment || 0),
    coinpayAdvance: Number(o.coinpayAdvance || 0),
    items: o.items.map((i) => ({ qty: Number(i.qty || 0), unitPrice: Number(i.unitPrice || 0) })),
    financingPlan: o.financingPlan ? { interestBps: Number(o.financingPlan.interestBps || 0) } : null,
  }));

  return {
    orders: ordersLite,
    supplierTotalsByOrder,
    supplierInvsByOrder,
  };
}

/** ========== Page ========== */
export default async function FacturarClientesPage() {
  const { orders, supplierTotalsByOrder, supplierInvsByOrder } = await loadData();

  return (
    <main
      style={{
        padding: 16,
        background: "#0f172a",
        minHeight: "100vh",
        color: "#e2e8f0",
        maxWidth: 720,
        margin: "0 auto",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Link
          href="/admin/facturacion"
          style={{
            background: "#334155",
            color: "#e2e8f0",
            padding: "8px 12px",
            borderRadius: 8,
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          ← Facturación
        </Link>
        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Facturar a clientes</h1>
      </div>

      <BillingClient
        orders={orders}
        supplierTotalsPairs={[...supplierTotalsByOrder.entries()]}
        supplierInvsPairs={[...supplierInvsByOrder.entries()]}
      />
    </main>
  );
}
