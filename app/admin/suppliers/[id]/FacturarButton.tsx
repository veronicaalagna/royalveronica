"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Muestra un pequeño flow por prompt para simplificar:
// - Tipo: PROD / SERVICE / JV
// - Para PROD: trae items de la orden y precarga unitCost con product.costNoVat (editable por prompt)
// - Para SERVICE/JV: pide monto neto y (si SERVICE) IVA%

type Props = {
  supplierId: string;
  orderId: string;
};

export default function FacturarButton({ supplierId, orderId }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;

    // 1) elegir tipo
    const kindRaw = prompt("Tipo de factura (PROD / SERVICE / JV):", "PROD");
    if (kindRaw == null) return;
    const kind = kindRaw.trim().toUpperCase();
    if (!["PROD", "SERVICE", "JV"].includes(kind)) {
      alert("Tipo inválido.");
      return;
    }

    setBusy(true);
    try {
      if (kind === "PROD") {
        // Obtengo los items de la orden (con product.costNoVat)
        const r = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
        if (!r.ok) throw new Error("No se pudo cargar la orden para armar la factura.");
        const j = await r.json();

        const items = Array.isArray(j.items) ? j.items : [];
        if (!items.length) throw new Error("La orden no tiene ítems para facturar.");

        // Construyo payload de factura PROD
        // unitCostCents = costNoVat * 100 (si tu backend usa centavos)
        const invItems = [];
        for (const it of items) {
          const costNoVat: number = Number(it?.product?.costNoVat || 0);
          const def = prompt(
            `Costo sin IVA para "${it?.product?.name ?? "Producto"}" (cant ${it.qty})`,
            String(Math.round(costNoVat))
          );
          if (def == null) return; // cancelado
          const unitCost = Math.max(0, Number(String(def).replace(/\./g, "").replace(",", ".")) || 0);
          invItems.push({
            productId: it.productId,
            qty: Number(it.qty || 1),
            unitCostCents: unitCost * 100, // mando centavos
          });
        }

        const vatPctStr = prompt("IVA % (ej: 21). Dejar 0 si no corresponde:", "21");
        if (vatPctStr == null) return;
        const vatPct = Math.max(0, Number(vatPctStr) || 0);

        const res = await fetch(`/api/suppliers/${supplierId}/invoices`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            kind: "PROD",
            vatPct,
            items: invItems,
          }),
        });

        if (!res.ok) throw new Error(await res.text());
      } else {
        // SERVICE / JV
        const amountStr = prompt(kind === "SERVICE" ? "Importe NETO (sin IVA):" : "Importe (JV sin IVA):", "0");
        if (amountStr == null) return;
        const amount = Math.max(0, Number(String(amountStr).replace(/\./g, "").replace(",", ".")) || 0);

        let vatPct = 0;
        if (kind === "SERVICE") {
          const vatStr = prompt("IVA % (ej: 21):", "21");
          if (vatStr == null) return;
          vatPct = Math.max(0, Number(vatStr) || 0);
        }

        const res = await fetch(`/api/suppliers/${supplierId}/invoices`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            kind,
            amountNet: amount, // ARS enteros
            vatPct,
          }),
        });

        if (!res.ok) throw new Error(await res.text());
      }

      // refresco
      router.refresh();
    } catch (err: any) {
      console.error(err);
      alert(err?.message || "No se pudo crear la factura.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={onClick} disabled={busy} className="btn btn-primary">
      {busy ? "Facturando..." : "Facturar"}
    </button>
  );
}
