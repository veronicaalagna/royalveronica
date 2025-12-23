// app/admin/orders/[id]/FinanceBox.tsx
"use client";

import React from "react";

type Mode = "CASH" | "CARD" | "OWN_FIN" | "BANK_FIN" | null | undefined;

type Props = {
  amount: number;               // bruto en ARS (mismo tipo que ya usás)
  mode: Mode;                   // modo de pago actual
  installments?: number | null; // cuotas actuales
  planId?: string | null;       // id del plan seleccionado (si hay)
  interestBps?: number | null;  // interés del plan (si ya lo tenés en el padre)
};

export default function FinanceBox({
  amount,
  mode,
  installments,
  planId,
  interestBps: interestBpsProp,
}: Props) {
  const [interestBps, setInterestBps] = React.useState<number>(0);
  const [loading, setLoading] = React.useState(false);

  // Busca el interés del plan si no vino por props
  React.useEffect(() => {
    let cancelled = false;

    async function load() {
      // Si ya vino del padre, úsalo y listo
      if (interestBpsProp != null) {
        setInterestBps(Number(interestBpsProp) || 0);
        return;
      }

      // Si tengo planId, busco ese plan puntual
      if (planId) {
        setLoading(true);
        try {
          const res = await fetch(`/api/financing-plans?planId=${planId}`, {
            cache: "no-store",
          });
          const data = await res.json();
          if (!cancelled && data?.plan?.interestBps != null) {
            setInterestBps(Number(data.plan.interestBps) || 0);
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      // Si no hay planId, pruebo con mode+installments
      if (mode && installments && installments > 1) {
        setLoading(true);
        try {
          const params = new URLSearchParams({
            mode: String(mode),
            installments: String(installments),
          });
          const res = await fetch(`/api/financing-plans?${params}`, {
            cache: "no-store",
          });
          const data = await res.json();
          if (!cancelled && data?.plan?.interestBps != null) {
            setInterestBps(Number(data.plan.interestBps) || 0);
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      // Contado o sin plan: 0%
      setInterestBps(0);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [planId, mode, installments, interestBpsProp]);

  const pct = (interestBps || 0) / 100; // ej.: 2500 bps -> 25.00%

  return (
    <div className="rounded-xl border p-3 text-sm bg-neutral-900/40">
      <div className="flex items-center justify-between">
        <span className="opacity-80">Interés</span>
        <strong className="tabular-nums">
          {loading ? "…" : `${pct.toFixed(2)} %`}
        </strong>
      </div>
      {/* Podés ampliar aquí más info si querés (cuotas, total con interés, etc.) */}
    </div>
  );
}
