import { Suspense } from "react";
import OrdersClient from "./OrdersClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function Page() {
  return (
    <Suspense fallback={<div style={{ padding: 12, fontSize: 14, color: "#64748b" }}>Cargando órdenes…</div>}>
      <OrdersClient />
    </Suspense>
  );
}
