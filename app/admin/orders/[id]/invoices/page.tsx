import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SupplierInvoicesPanel from "./SupplierInvoicesPanel";

export const dynamic = "force-dynamic";

export default async function InvoicesPage({ params }: { params: { id: string } }) {
  const id = (await Promise.resolve(params)).id;

  const order = await prisma.purchaseOrder.findUnique({
    where: { id },
    select: {
      id: true,
      code: true,
      supplierId: true,
      items: {
        select: {
          id: true,
          qty: true,
          productId: true,
          product: { select: { id: true, name: true, costNoVat: true } }, // <-- trae costo base
        },
      },
    },
  });

  if (!order) {
    return (
      <main className="container">
        <div className="toolbar">
          <Link href="/admin/orders" className="btn btn-secondary">← Órdenes</Link>
          <h1 style={{fontSize:24,fontWeight:700,margin:0}}>Orden no encontrada</h1>
          <span />
        </div>
      </main>
    );
  }

  const suppliers = await prisma.supplier.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <main className="container">
      <div className="toolbar">
        <Link href={`/admin/orders/${order.id}`} className="btn btn-secondary">← Volver</Link>
        <h1 style={{fontSize:24,fontWeight:700,margin:0}}>Facturas del proveedor</h1>
        <span />
      </div>

      <div className="card" style={{padding:16, marginTop:12}}>
        <div style={{marginBottom:10, opacity:0.85}}>
          <strong>Orden:</strong> {order.code ?? order.id}
        </div>
        <SupplierInvoicesPanel
          orderId={order.id}
          orderCode={order.code ?? order.id}
          initialItems={order.items?.map(it => ({
            orderItemId: it.id,
            productId: it.productId,
            productName: it.product?.name ?? "(s/ nombre)",
            qty: it.qty,
            // prefijo costo desde product.costNoVat (si existe)
            unitCostPesos: (it.product?.costNoVat ?? "")?.toString() || "",
            include: true,
          })) || []}
          suppliers={suppliers}
        />
      </div>
    </main>
  );
}