"use client";
import React from "react";

export default function OrderPaymentsPanel({ orderId, paymentMode }: { orderId: string; paymentMode?: "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN" }) {
  const blocked = paymentMode === "CARD" || paymentMode === "BANK_FIN";

  return (
    <section className="card">
      <h3>Pagos de la orden</h3>
      {blocked ? (
        <p className="text-sm text-yellow-300">
          Esta orden es financiada por tarjeta o empresa. Los cobros se registran en <strong>Cuentas por cobrar</strong>, no aquí.
        </p>
      ) : (
        <form method="post" action={`/api/orders/${orderId}/payments`}>
          {/* ... tus inputs/UX ... */}
          <button className="btn btn-primary">Registrar pago</button>
        </form>
      )}
    </section>
  );
}
