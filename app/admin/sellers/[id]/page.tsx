import Link from "next/link";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import SellerPanel from "./SellerPanel";

// mismo helper que usás en alianzas para baseURL
async function getBaseUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return process.env.NEXT_PUBLIC_BASE_URL ?? `${proto}://${host}`;
}

// trae comisiones del vendedor
async function getData(id: string) {
  const base = await getBaseUrl();
  // Este endpoint existe en tu repo (/app/api/commissions/route.ts).
  // Acepta sellerId para calcular de vendedor.
  const r = await fetch(`${base}/api/commissions?sellerId=${id}`, {
    cache: "no-store",
  });
  if (!r.ok) {
    try {
      return await r.json();
    } catch {}
    return { error: `HTTP ${r.status}` };
  }
  return r.json();
}

const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n || 0);

export default async function SellerDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getData(id);
  if (data?.error) {
    return (
      <main className="container">
        <div className="toolbar">
          <Link href="/admin/sellers" className="btn btn-secondary">
            ← Volver
          </Link>
        </div>
        <h1>Error</h1>
        <p>{String(data.error)}</p>
      </main>
    );
  }

  const { seller, totals, orders, payments } = data;

  // Igual que en alianzas: asegurar orderCode consultando purchaseOrder
  const orderIds = Array.from(
    new Set(
      (orders || [])
        .map((o: any) => String(o.orderId || o.id || ""))
        .filter(Boolean)
    )
  );

  let ordersWithCode: any[] = orders || [];
  if (orderIds.length) {
    const codes = await prisma.purchaseOrder.findMany({
      where: { id: { in: orderIds } },
      select: { id: true, code: true },
    });
    const codeById = new Map(codes.map((x) => [x.id, x.code]));
    ordersWithCode = (orders || []).map((o: any) => ({
      ...o,
      orderCode:
        o.orderCode ??
        o.order?.code ??
        codeById.get(o.orderId || o.id) ??
        o.orderId ??
        o.id,
    }));
  }

  return (
    <main className="container">
      <div className="toolbar">
        <Link href="/admin/sellers" className="btn btn-secondary">
          ← Volver
        </Link>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>
          Comisiones {seller?.fullName || ""}
        </h1>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="k">A cobrar (bruto)</div>
          <div className="v">{money(totals?.due || 0)}</div>
        </div>
        <div className="stat">
          <div className="k">Pagado</div>
          <div className="v">{money(totals?.paid || 0)}</div>
        </div>
        <div className="stat">
          <div className="k">Pendiente</div>
          <div className="v">{money(totals?.outstanding || 0)}</div>
        </div>
      </div>

      <SellerPanel sellerId={id} orders={ordersWithCode} payments={payments} />
    </main>
  );
}
