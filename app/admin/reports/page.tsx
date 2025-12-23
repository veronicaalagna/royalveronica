import Link from "next/link";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/* ========== Utils ========== */
const money = (v: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(v || 0));

const yyyymmdd = (d: Date) => d.toISOString().slice(0, 10);

type SP = { from?: string; to?: string };

/* ====== Total de SupplierInvoice ====== */
function supplierInvoiceTotalUnits(inv: any): number {
  const vatPct = Number(inv?.vatPct ?? 0);

  if (inv?.kind === "PROD") {
    const baseCents = (inv?.items || []).reduce(
      (a: number, it: any) =>
        a + Number(it?.qty || 0) * Number(it?.unitCostCents || 0),
      0
    );
    const totalCents = Math.round(baseCents * (1 + vatPct / 100));
    return totalCents / 100;
  }

  // SERVICE/JV
  const netCents = Number(inv?.amountNet || 0);
  const totalCents =
    inv?.kind === "SERVICE" ? Math.round(netCents * (1 + vatPct / 100)) : netCents;
  return totalCents / 100;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams?: SP;
}) {
  try {
    // Rango por defecto: mes actual (UTC)
    const now = new Date();
    const firstDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const lastDay = new Date(nextMonth.getTime() - 1);

    const from = searchParams?.from
      ? new Date(`${searchParams.from}T00:00:00.000Z`)
      : firstDay;
    const to = searchParams?.to
      ? new Date(`${searchParams.to}T23:59:59.999Z`)
      : lastDay;

    /* ========= Órdenes en rango ========= */
    const orders = await prisma.purchaseOrder.findMany({
      where: { createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: "asc" },
      include: {
        items: { select: { qty: true, unitPrice: true } },
        financingPlan: { select: { interestBps: true } },
        seller: { select: { commissionBps: true } },
        alliance: { select: { commissionBps: true } },
      },
    });

    const orderIds = orders.map((o) => o.id);

    /* ========= Facturas proveedor por orden (en rango) ========= */
    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: { orderId: { in: orderIds }, createdAt: { gte: from, lte: to } },
      include: { items: true },
    });

    const invSumByOrder = new Map<string, number>();
    for (const inv of supplierInvoices) {
      const tot = supplierInvoiceTotalUnits(inv);
      invSumByOrder.set(inv.orderId, (invSumByOrder.get(inv.orderId) || 0) + tot);
    }

    /* ========= Comisiones pagadas (en rango) ========= */
    const commissionPayments = await prisma.commissionPayment.findMany({
      where: {
        createdAt: { gte: from, lte: to },
        orderId: { in: orderIds },
      },
      select: { orderId: true, amount: true, sellerId: true, allianceId: true },
    });

    const comVendPayByOrder = new Map<string, number>();
    const comAliPayByOrder = new Map<string, number>();
    for (const c of commissionPayments) {
      const amt = Number(c.amount || 0); // PESOS
      if (c.sellerId) {
        comVendPayByOrder.set(
          c.orderId!,
          (comVendPayByOrder.get(c.orderId!) || 0) + amt
        );
      }
      if (c.allianceId) {
        comAliPayByOrder.set(
          c.orderId!,
          (comAliPayByOrder.get(c.orderId!) || 0) + amt
        );
      }
    }

    /* ========= Acreditaciones de banco (BankCredit) en el período ========= */
    const bankCredits = await prisma.bankCredit.findMany({
      where: { orderId: { in: orderIds }, createdAt: { gte: from, lte: to } },
      select: { orderId: true, amount: true },
    });
    const creditedByOrder = new Map<string, number>();
    for (const bc of bankCredits) {
      creditedByOrder.set(
        bc.orderId,
        (creditedByOrder.get(bc.orderId) || 0) + Number(bc.amount || 0)
      );
    }

    /* ========= Métricas por orden ========= */
    type Row = {
      key: string;
      label: string;
      ingresos: number;
      intCobrados: number;
      factProv: number;
      comVend: number;
      comAli: number;
      comBanco: number;
      resultado: number;
    };

    const rows: Row[] = [];

    for (const o of orders as any[]) {
      const label = `ORD ${o.code ?? o.id.slice(0, 8)}`;

      const itemsSubtotal = (o.items || []).reduce(
        (acc: number, it: any) =>
          acc + Number(it.unitPrice || 0) * Number(it.qty || 0),
        0
      ); // PESOS
      const discount = Number(o.discount || 0);
      const downPayment = Number(o.downPayment || 0);
      const coinpay = Number(o.coinpayAdvance || 0);

      const ingresos = Math.max(0, itemsSubtotal - discount);

      // Intereses cobrados (CARD / OWN_FIN) sobre principal (ingresos - anticipo - coinpay)
      let intCobrados = 0;
      if (o.paymentMode === "CARD" || o.paymentMode === "OWN_FIN") {
        const bps = Number(o?.financingPlan?.interestBps || 0); // ej: 1200 = 12%
        const principal = Math.max(0, ingresos - downPayment - coinpay);
        intCobrados = (principal * bps) / 10000;
      }

      // Facturas proveedor en el rango
      const factProv = invSumByOrder.get(o.id) || 0;

      // Comisiones pagadas (si no hay pago, calculo por BPS sobre ingresos)
      const calcVend =
        (ingresos * Number(o?.seller?.commissionBps || 0)) / 10000;
      const calcAli =
        (ingresos * Number(o?.alliance?.commissionBps || 0)) / 10000;
      const comVendPaid = comVendPayByOrder.get(o.id) || 0;
      const comAliPaid = comAliPayByOrder.get(o.id) || 0;
      const comVend = comVendPaid > 0 ? comVendPaid : calcVend;
      const comAli = comAliPaid > 0 ? comAliPaid : calcAli;

      // Comisión banco (solo CARD) => should - acreditado(en período)
      let comBanco = 0;
      if (o.paymentMode === "CARD") {
        const bps = Number(o?.financingPlan?.interestBps || 0);
        const principal = Math.max(0, ingresos - downPayment - coinpay);
        const should = Math.round(principal * (1 + bps / 10000)); // monto a acreditar
        const accredited = creditedByOrder.get(o.id) || 0; // acreditado en el período
        comBanco = Math.max(0, should - accredited);
      }

      const resultado =
        ingresos + intCobrados - (factProv + comVend + comAli + comBanco);

      rows.push({
        key: o.id,
        label,
        ingresos,
        intCobrados,
        factProv,
        comVend,
        comAli,
        comBanco,
        resultado,
      });
    }

    const totals = rows.reduce(
      (a, r) => {
        a.ingresos += r.ingresos;
        a.intCobrados += r.intCobrados;
        a.factProv += r.factProv;
        a.comVend += r.comVend;
        a.comAli += r.comAli;
        a.comBanco += r.comBanco;
        a.resultado += r.resultado;
        return a;
      },
      {
        ingresos: 0,
        intCobrados: 0,
        factProv: 0,
        comVend: 0,
        comAli: 0,
        comBanco: 0,
        resultado: 0,
      }
    );

    /* ================= UI: Vertical / Mobile-first ================= */
    const pageStyle: React.CSSProperties = {
      padding: 12,
      background: "#0f172a",
      minHeight: "100vh",
      color: "#e2e8f0",
    };
    const headerRow: React.CSSProperties = {
      display: "flex",
      alignItems: "center",
      gap: 8,
      marginBottom: 12,
    };
    const filterForm: React.CSSProperties = {
      marginLeft: "auto",
      display: "flex",
      gap: 8,
      alignItems: "center",
    };
    const card: React.CSSProperties = {
      background: "#0b1220",
      border: "1px solid #334155",
      borderRadius: 12,
      padding: 12,
      display: "grid",
      gap: 8,
    };
    const grid: React.CSSProperties = {
      display: "grid",
      gridTemplateColumns: "1fr",
      gap: 12,
    };
    // en pantallas anchas, 2 columnas
    const gridWide: React.CSSProperties = {
      ...grid,
      gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    };
    const row: React.CSSProperties = {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
      fontSize: 14,
      borderBottom: "1px solid #1f2937",
      paddingBottom: 6,
    };
    const title: React.CSSProperties = { fontWeight: 800, fontSize: 16 };

    return (
      <main style={pageStyle}>
        <div style={headerRow}>
          <Link
            href="/admin"
            style={{
              background: "#334155",
              color: "#e2e8f0",
              padding: "8px 12px",
              borderRadius: 8,
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            ← Menú
          </Link>
          <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Reportes</h1>

          <form method="get" style={filterForm}>
            <input
              type="date"
              name="from"
              defaultValue={yyyymmdd(from)}
              style={{
                background: "#0b1220",
                color: "#e2e8f0",
                border: "1px solid #334155",
                padding: "8px 10px",
                borderRadius: 8,
              }}
            />
            <input
              type="date"
              name="to"
              defaultValue={yyyymmdd(to)}
              style={{
                background: "#0b1220",
                color: "#e2e8f0",
                border: "1px solid #334155",
                padding: "8px 10px",
                borderRadius: 8,
              }}
            />
            <button
              type="submit"
              style={{
                background: "#22c55e",
                color: "#052e16",
                padding: "8px 12px",
                borderRadius: 8,
                fontWeight: 800,
                border: "none",
              }}
            >
              Aplicar
            </button>
          </form>
        </div>

        {/* Totales (si hay datos) */}
        {rows.length > 0 && (
          <section style={{ ...card, marginBottom: 12 }}>
            <div style={{ ...row, borderBottom: "none", paddingBottom: 0 }}>
              <div style={title}>Totales del período</div>
            </div>
            <div style={gridWide}>
              <div style={card}>
                <div style={row}><span>Ingresos</span><strong>{money(totals.ingresos)}</strong></div>
                <div style={row}><span>Intereses cobrados</span><strong>{money(totals.intCobrados)}</strong></div>
              </div>
              <div style={card}>
                <div style={row}><span>Facturas proveedor</span><strong>{money(totals.factProv)}</strong></div>
                <div style={row}><span>Comisiones vendedores</span><strong>{money(totals.comVend)}</strong></div>
              </div>
              <div style={card}>
                <div style={row}><span>Comisiones alianzas</span><strong>{money(totals.comAli)}</strong></div>
                <div style={row}><span>Comisión banco (CARD)</span><strong>{money(totals.comBanco)}</strong></div>
              </div>
              <div style={{ ...card, background: "#071426" }}>
                <div style={{ ...row, fontWeight: 800, borderBottom: "none" }}>
                  <span>Resultado</span>
                  <span>{money(totals.resultado)}</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Tarjetas por orden */}
        <section style={{ ...grid, gap: 12 }}>
          {rows.map((r) => (
            <article key={r.key} style={card}>
              <div style={{ ...row, borderBottom: "none", paddingBottom: 0 }}>
                <div style={title}>{r.label}</div>
              </div>
              <div style={row}><span>Ingresos</span><strong>{money(r.ingresos)}</strong></div>
              <div style={row}><span>Intereses cobrados (tarj/propio)</span><strong>{money(r.intCobrados)}</strong></div>
              <div style={row}><span>Facturas proveedor</span><strong>{money(r.factProv)}</strong></div>
              <div style={row}><span>Comisiones vendedores</span><strong>{money(r.comVend)}</strong></div>
              <div style={row}><span>Comisiones alianzas</span><strong>{money(r.comAli)}</strong></div>
              <div style={row}><span>Comisión banco (CARD)</span><strong>{money(r.comBanco)}</strong></div>
              <div style={{ ...row, fontWeight: 800, borderBottom: "none" }}>
                <span>Resultado</span>
                <span>{money(r.resultado)}</span>
              </div>
            </article>
          ))}

          {rows.length === 0 && (
            <div
              style={{
                textAlign: "center",
                color: "#94a3b8",
                padding: 16,
                border: "1px solid #334155",
                borderRadius: 12,
                background: "#0b1220",
              }}
            >
              No hay órdenes en el rango seleccionado.
            </div>
          )}
        </section>
      </main>
    );
  } catch (err: any) {
    return (
      <main style={{ padding: 16 }}>
        <h1>Reportes</h1>
        <p style={{ color: "crimson" }}>No se pudieron cargar los reportes.</p>
        <pre style={{ whiteSpace: "pre-wrap" }}>{String(err?.message || err)}</pre>
        <Link href="/admin" style={{ textDecoration: "none" }}>
          Volver
        </Link>
      </main>
    );
  }
}
