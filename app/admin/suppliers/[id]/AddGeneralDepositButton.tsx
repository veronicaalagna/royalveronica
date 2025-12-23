"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  supplierId: string;
  onCreated?: () => void;
};

export default function AddGeneralDepositButton({ supplierId, onCreated }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;

    const raw = prompt("Importe del depósito (ARS):");
    if (!raw) return;

    const amount = Number(String(raw).replace(/[^\d.-]/g, ""));
    if (!isFinite(amount) || amount <= 0) {
      alert("Importe inválido.");
      return;
    }

    const note = prompt("Observación (opcional):") || "";

    setBusy(true);
    try {
      const res = await fetch(`/api/suppliers/${supplierId}/deposits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, note }),
      });
      if (!res.ok) throw new Error(await res.text());

      onCreated?.();
      if (location.pathname.startsWith("/admin/suppliers/")) {
        router.refresh();
      } else {
        location.reload();
      }
    } catch (err) {
      alert("No se pudo registrar el depósito.");
      console.error(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="btn btn-primary" onClick={onClick} disabled={busy}>
      {busy ? "Guardando..." : "Depósito (sin orden)"}
    </button>
  );
}