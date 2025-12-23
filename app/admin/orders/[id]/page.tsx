"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Item = {
  id: string;
  productId: string;
  qty: number;
  unitPrice: number;
  product?: { name: string; sku: string | null };
};

type Order = {
  id: string;
  code: string;
  createdAt: string;
  client?: { id: string; fullName: string | null };
  seller?: { id: string; fullName: string | null };
  alliance?: { id: string; name: string | null };
  supplier?: { id: string; name: string | null };
  financingPlan?: { id: string; installments: number; interestBps: number };
  discount: number;
  downPayment: number;
  coinpayAdvance: number;
  items: Item[];
};

export default function OrderView({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const r = await fetch(`/api/orders/${params.id}`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      setOrder(j);
    } else {
      setOrder(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [params.id]);

  async function del() {
    if (!confirm("¿Eliminar la orden?")) return;
    const r = await fetch(`/api/orders/${params.id}`, { method: "DELETE" });
    if (r.ok) {
      router.push("/admin/orders");
      router.refresh();
    } else {
      const j = await r.json().catch(() => ({}));
      alert(j?.error || "No se pudo eliminar");
    }
  }

  const itemsTotal = (order?.items || []).reduce(
    (a, it) => a + it.qty * it.unitPrice,
    0
  );
  const total =
    itemsTotal - (order?.discount || 0) - (order?.downPayment || 0) - (order?.coinpayAdvance || 0);

  return (
    <main style={{ padding: 16, maxWidth: 900, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>Orden {order?.code || ""}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/orders" className="btn btn-secondary">Volver</Link>
          <Link href={`/admin/orders/${params.id}/edit`} className="btn btn-primary">Editar</Link>
          <button className="btn btn-danger" onClick={del}>Eliminar</button>
        </div>
      </div>

      {loading ? (
        <div>Cargando...</div>
      ) : !order ? (
        <div>No encontrada.</div>
      ) : (
        <>
          <div className="card" style={{ padding: 12, marginBottom: 12 }}>
            <div><b>Cliente:</b> {order.client?.fullName || "-"}</div>
            <div><b>Vendedor:</b> {order.seller?.fullName || "-"}</div>
            <div><b>Alianza:</b> {order.alliance?.name || "-"}</div>
            <div><b>Proveedor:</b> {order.supplier?.name || "-"}</div>
            {order.financingPlan ? (
              <div>
                <b>Plan:</b> {order.financingPlan.installments} cuotas —{" "}
                {(order.financingPlan.interestBps / 100).toFixed(2)}% interés
              </div>
            ) : (
              <div><b>Plan:</b> -</div>
            )}
            <div><b>Descuento:</b> ${order.discount}</div>
            <div><b>Anticipo:</b> ${order.downPayment}</div>
            <div><b>Coinpay:</b> ${order.coinpayAdvance}</div>
          </div>

          <div className="card" style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Producto</th>
                  <th>Cant</th>
                  <th>Unitario</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.product?.sku || "-"}</td>
                    <td>{it.product?.name || it.productId}</td>
                    <td>{it.qty}</td>
                    <td>${it.unitPrice}</td>
                    <td>${it.qty * it.unitPrice}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} style={{ textAlign: "right" }}>Total items</td>
                  <td>${itemsTotal}</td>
                </tr>
                <tr>
                  <td colSpan={4} style={{ textAlign: "right" }}>Total final</td>
                  <td>${total}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
