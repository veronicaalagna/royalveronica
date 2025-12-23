"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/* =================== RUTAS =================== */
const API = {
  suppliers: `/api/suppliers`,
  ordersBySupplier: (id: string) => `/api/orders?supplierId=${id}`,
  orderDetail: (orderId: string) => `/api/orders/${orderId}`,
  supplierPayments: (supplierId: string) => `/api/supplier-payments?supplierId=${supplierId}`,
  supplierInvoices: (supplierId: string) => `/api/supplier-invoices?supplierId=${supplierId}`,
};

// ✅ Ajustá esto si tu formulario “nuevo proveedor” está en otra ruta:
const NEW_PATH = `/admin/suppliers/new`;

type Supplier = { id: string; name: string; };

type SupplierPayment = { id: string; orderId?: string | null; amountCents: number; note?: string | null; };
type SupplierInvoiceItem = { qty: number; unitCostCents: number; };
type SupplierInvoice = { id: string; orderId: string; kind: "PROD"|"SERVICE"|"JV"; amountNet?: number|null; vatPct?: number|null; items?: SupplierInvoiceItem[]; };

type OrderLite = {
  id: string;
  code: string;
  paymentMode?: "CASH"|"OWN_FIN"|"CARD"|"BANK_FIN"|null;
  coinpayAdvance?: number; // PESOS
  discount?: number;       // PESOS
  downPayment?: number;    // PESOS
};

const money = (n:number)=> new Intl.NumberFormat("es-AR",{ style:"currency", currency:"ARS", maximumFractionDigits:0 }).format(Math.round(n||0));

async function safeJson(res: Response) {
  if (!res.ok) {
    const txt = await res.text().catch(()=> "");
    const msg = txt && txt.length<300 ? txt : `HTTP ${res.status} ${res.statusText}`;
    throw new Error(msg || "Error de red");
  }
  const text = await res.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new Error("La API devolvió un cuerpo no-JSON"); }
}

function invoiceTotalPesos(inv: SupplierInvoice): number {
  const vat = Number(inv.vatPct ?? 0);
  if (inv.kind === "PROD") {
    const baseCents = (inv.items||[]).reduce((a, it)=> a + Number(it.qty||0)*Number(it.unitCostCents||0), 0);
    const totalCents = Math.round(baseCents * (1 + vat/100));
    return totalCents/100;
  }
  const net = Number(inv.amountNet || 0);
  const totalCents = inv.kind==="SERVICE" ? Math.round(net * (1 + vat/100)) : net;
  return totalCents/100;
}

export default function SuppliersPage() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string|null>(null);
  const [rows, setRows] = useState<Array<{id:string; name:string; balance:number}>>([]);

  useEffect(()=> {
    (async ()=> {
      setLoading(true); setErr(null);
      try {
        // Proveedores
        const sj = await safeJson(await fetch(API.suppliers, { cache:"no-store" }));
        const list: Supplier[] = (Array.isArray(sj) ? sj : (sj as any)?.items || []).map((s:any)=>({ id:String(s.id), name:String(s.name) }));

        const out: Array<{id:string; name:string; balance:number}> = [];
        for (const sup of list) {
          const [oj, pj, ij] = await Promise.all([
            safeJson(await fetch(API.ordersBySupplier(sup.id), { cache:"no-store" })),
            safeJson(await fetch(API.supplierPayments(sup.id), { cache:"no-store" })),
            safeJson(await fetch(API.supplierInvoices(sup.id), { cache:"no-store" })),
          ]);

          const ords: OrderLite[] = (Array.isArray(oj)? oj : (oj as any)?.items || []).map((o:any)=>({
            id: String(o.id),
            code: String(o.code),
            paymentMode: o.paymentMode || null,
            coinpayAdvance: Number(o.coinpayAdvance || 0),
            discount: Number(o.discount || 0),
            downPayment: Number(o.downPayment || 0),
          }));

          // Depósitos (excluir anticipos/coinpay)
          const pays: SupplierPayment[] = ((Array.isArray(pj)? pj : (pj as any)?.items || []) as any[])
            .filter(p=>{
              const note = String(p.note || "").toLowerCase();
              const isCoinpayish = note.includes("coinpay") || note.includes("anticipo") || note.includes("adelanto");
              return !isCoinpayish;
            })
            .map(p=>({
              id: String(p.id),
              orderId: p.orderId ? String(p.orderId) : null,
              amountCents: Number(p.amount ?? p.amountCents ?? 0),
              note: p.note ?? null,
            }));

          // Facturas
          const invs: SupplierInvoice[] = ((Array.isArray(ij)? ij : (ij as any)?.items || []) as any[]).map(inv=>({
            id: String(inv.id),
            orderId: String(inv.orderId),
            kind: (inv.kind || "PROD"),
            amountNet: inv.amountNet ?? null,
            vatPct: inv.vatPct ?? null,
            items: (inv.items || []).map((it:any)=>({ qty:Number(it.qty||0), unitCostCents:Number(it.unitCostCents||0) }))
          }));

          // Agrupar
          const paysByOrder = new Map<string, SupplierPayment[]>();
          for (const p of pays) {
            const k = String(p.orderId || "NO_ORDER");
            if (!paysByOrder.has(k)) paysByOrder.set(k, []);
            paysByOrder.get(k)!.push(p);
          }
          const invsByOrder = new Map<string, SupplierInvoice[]>();
          for (const inv of invs) {
            const k = String(inv.orderId);
            if (!invsByOrder.has(k)) invsByOrder.set(k, []);
            invsByOrder.get(k)!.push(inv);
          }

          // BANK_FIN → adelanto empresa = suma de cuotas (principal financiado real + intereses)
          const bankAdvanceByOrder = new Map<string, number>();
          const bf = ords.filter(o=> o.paymentMode === "BANK_FIN");
          if (bf.length > 0) {
            const entries = await Promise.all(bf.map(async (o)=>{
              try {
                const j = await safeJson(await fetch(API.orderDetail(o.id), { cache:"no-store" }));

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
                  (j as any)?.data?.items ?? [];
                const discount =
                  Number((j as any)?.discount ?? (j as any)?.order?.discount ?? 0) || Number(o.discount||0) || 0;
                const downPayment =
                  Number((j as any)?.downPayment ?? (j as any)?.order?.downPayment ?? 0) || Number(o.downPayment||0) || 0;
                const coinpayAdvance =
                  Number((j as any)?.coinpayAdvance ?? (j as any)?.order?.coinpayAdvance ?? 0) || Number(o.coinpayAdvance||0) || 0;
                const fp =
                  (j as any)?.financingPlan ??
                  (j as any)?.order?.financingPlan ??
                  (j as any)?.data?.financingPlan ?? null;
                const interestBps = Number(fp?.interestBps ?? 0);

                const subtotal = (Array.isArray(items)? items : []).reduce(
                  (a:number, it:any)=> a + Number(it.qty||0) * Number(it.unitPrice || it.price || 0),
                  0
                );

                let principalPesos: number | null = null;
                if (rawAmountToFinance != null) {
                  const n = Number(rawAmountToFinance);
                  principalPesos = n > 1_000_000 ? Math.round(n)/100 : n;
                }
                if (principalPesos == null || Number.isNaN(principalPesos)) {
                  principalPesos = Math.max(0, subtotal - discount - downPayment - coinpayAdvance);
                }

                const totalInstallments = Math.round(principalPesos * (1 + interestBps/10000));
                return [o.id, totalInstallments] as const;
              } catch {
                return [o.id, 0] as const;
              }
            }));
            for (const [oid, val] of entries) bankAdvanceByOrder.set(oid, val);
          }

          // Suma saldos por orden
          const supplierBalance = ords.reduce((acc, o)=>{
            const invsO = invsByOrder.get(o.id) || [];
            const paysO = paysByOrder.get(o.id) || [];
            const totalFacturas = invsO.reduce((a, inv)=> a + invoiceTotalPesos(inv), 0);
            const totalDepositos = paysO.reduce((a, p)=> a + Number(p.amountCents||0)/100, 0);
            const coinpay = Number(o.coinpayAdvance || 0);
            const bankAdvance = o.paymentMode==="BANK_FIN" ? Number(bankAdvanceByOrder.get(o.id) || 0) : 0;
            const saldo = totalFacturas - coinpay - totalDepositos - bankAdvance;
            return acc + saldo;
          }, 0);

          out.push({ id: sup.id, name: sup.name, balance: supplierBalance });
        }

        out.sort((a,b)=> Math.abs(b.balance) - Math.abs(a.balance));
        setRows(out);
      } catch (e:any) {
        setErr(e?.message || "No se pudo cargar proveedores");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* ======= UI ======= */
  const container: React.CSSProperties = {
    padding: 10,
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
    marginBottom: 10,
  };
  const newBtn: React.CSSProperties = {
    background: "#2563eb",
    color: "#fff",
    borderRadius: 8,
    padding: "8px 10px",
    textDecoration: "none",
    fontSize: 13,
  };
  const listHeader: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr auto auto",
    gap: 8,
    padding: "6px 4px",
    fontSize: 12,
    opacity: 0.8,
  };
  const rowStyle: React.CSSProperties = {
    background: "#0f172a",
    border: "1px solid #1f2937",
    borderRadius: 12,
    padding: 12,
    display: "grid",
    gridTemplateColumns: "1fr auto auto",
    alignItems: "center",
    gap: 8,
  };
  const btn: React.CSSProperties = {
    background: "#1f2937",
    color: "#e5e7eb",
    border: "1px solid #334155",
    borderRadius: 8,
    padding: "6px 10px",
    fontSize: 12,
    textDecoration: "none",
    textAlign: "center",
  };

  if (loading) return <main style={container}>Cargando proveedores…</main>;
  if (err) return <main style={container}><div style={{background:"#1f2937",border:"1px solid #7f1d1d",color:"#fecaca",padding:10,borderRadius:8}}>{err}</div></main>;

  return (
    <main style={container}>
      <div style={headerRow}>
        <h1 style={{ fontSize: 18, fontWeight: 800 }}>Proveedores</h1>
        <Link href={NEW_PATH} style={newBtn}>Nuevo proveedor</Link>
      </div>

      <div style={listHeader}>
        <div>Proveedor</div>
        <div>Saldo</div>
        <div style={{ textAlign: "right" }}>Acciones</div>
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((r)=>(
          <div key={r.id} style={rowStyle}>
            <div style={{ fontWeight: 700 }}>{r.name}</div>
            <div style={{ fontWeight: 800 }}>{money(r.balance)}</div>
            <div style={{ display: "flex", gap: 6, justifySelf: "end" }}>
              <Link href={`/admin/suppliers/${r.id}`} style={btn}>Detalle</Link>
              {/* 🔧 Editar apuntando a /admin/suppliers/[id]/edit */}
              <Link href={`/admin/suppliers/${r.id}/edit`} style={btn}>Editar</Link>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
