"use client";

import React from "react";
import { useRouter } from "next/navigation";

type SellerInitial = {
  id: string;
  fullName: string;
  phone?: string | null;
  email?: string | null;
  commissionBps?: number | null;
  distributorId?: string | null; // opcional
};

type Props = {
  initial: SellerInitial;
  distributors?: { id: string; name: string }[]; // opcional para seleccionar distribuidor
};

export default function SellerEditForm({ initial, distributors = [] }: Props) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    const fd = new FormData(e.currentTarget);

    // Normalización
    const payload = {
      fullName: String(fd.get("fullName") || "").trim(),
      phone: String(fd.get("phone") || "").trim() || null,
      email: String(fd.get("email") || "").trim() || null,
      commissionBps: Number(fd.get("commissionBps") || 0),
      distributorId: (String(fd.get("distributorId") || "").trim() || null) || null,
    };

    try {
      const res = await fetch(`/api/sellers/${initial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        // Intentar leer JSON de error, si no, texto
        let msg = `Error al guardar (HTTP ${res.status})`;
        try {
          const txt = await res.text();
          if (txt) {
            try {
              const j = JSON.parse(txt);
              msg = j?.error || j?.message || txt || msg;
            } catch {
              msg = txt || msg;
            }
          }
        } catch {}
        throw new Error(msg);
      }

      // OK
      // Opcional: podrías leer el JSON para refrescar algún estado
      // const data = await res.json();
      router.push(`/admin/sellers/${initial.id}`);
      router.refresh();
    } catch (e: any) {
      setErr(e?.message || "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 8 }}>
      {err && (
        <div
          style={{
            background: "#1f2937",
            border: "1px solid #7f1d1d",
            color: "#fecaca",
            padding: 10,
            borderRadius: 8,
          }}
        >
          {err}
        </div>
      )}

      <label style={{ display: "grid", gap: 6 }}>
        Nombre completo
        <input
          name="fullName"
          defaultValue={initial.fullName}
          required
          style={input}
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        Teléfono
        <input name="phone" defaultValue={initial.phone || ""} style={input} />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        Email
        <input name="email" defaultValue={initial.email || ""} style={input} />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        Comisión (bps)
        <input
          name="commissionBps"
          type="number"
          min={0}
          max={100000}
          defaultValue={initial.commissionBps ?? 0}
          style={input}
        />
      </label>

      {distributors.length > 0 && (
        <label style={{ display: "grid", gap: 6 }}>
          Distribuidor (opcional)
          <select
            name="distributorId"
            defaultValue={initial.distributorId || ""}
            style={input}
          >
            <option value="">— Ninguno —</option>
            {distributors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={() => router.push(`/admin/sellers/${initial.id}`)}
          style={btn("#334155")}
          disabled={saving}
        >
          Cancelar
        </button>
        <button type="submit" style={btn("#22c55e")} disabled={saving}>
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}

const input: React.CSSProperties = {
  height: 36,
  borderRadius: 8,
  padding: "0 8px",
  border: "1px solid #334155",
  background: "#111827",
  color: "#f1f5f9",
  fontSize: 14,
};

const btn = (bg: string): React.CSSProperties => ({
  background: bg,
  border: 0,
  color: "#fff",
  borderRadius: 8,
  padding: "8px 10px",
  fontSize: 13,
});
