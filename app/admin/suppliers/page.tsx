"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Supplier = {
  id: string;
  name: string;
  cuit?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  phone?: string | null;
  email?: string | null;
};

async function safeJson(res: Response) {
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(txt || `HTTP ${res.status} ${res.statusText}`);
  }
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    cuit: "",
    bankName: "",
    bankAccount: "",
    phone: "",
    email: "",
  });

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const j = await safeJson(await fetch("/api/suppliers", { cache: "no-store" }));
      setSuppliers(Array.isArray(j) ? j : []);
    } catch (e: any) {
      setErr(e?.message || "No se pudieron cargar los proveedores");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createSupplier() {
    try {
      const r = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      await safeJson(r);
      setCreating(false);
      setForm({ name: "", cuit: "", bankName: "", bankAccount: "", phone: "", email: "" });
      await load();
    } catch (e: any) {
      alert(e?.message || "No se pudo crear el proveedor");
    }
  }

  async function deleteSupplier(id: string) {
    if (!confirm("¿Borrar proveedor?")) return;
    try {
      const r = await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
      if (!r.ok) {
        const msg = await r.text().catch(() => "");
        throw new Error(msg || "No se pudo borrar");
      }
      await load();
    } catch (e: any) {
      alert(e?.message || "No se pudo borrar el proveedor");
    }
  }

  // ===== Estilos compactos =====
  const page: React.CSSProperties = { padding: 10, maxWidth: 520, margin: "0 auto", color: "#e5e7eb", background: "#0b1120", minHeight: "100vh" };
  const card: React.CSSProperties = { background: "#0f172a", border: "1px solid #1f2937", borderRadius: 12, padding: 12, display: "grid", gap: 8 };
  const row: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 };
  const btn = (bg: string): React.CSSProperties => ({ background: bg, border: "none", color: "#fff", borderRadius: 8, padding: "8px 10px", fontSize: 13 });
  const btnGhost: React.CSSProperties = { background: "#1f2937", color: "#e5e7eb", border: "1px solid #334155", borderRadius: 8, padding: "6px 8px", fontSize: 12 };
  const input: React.CSSProperties = { height: 36, borderRadius: 8, padding: "0 8px", border: "1px solid #334155", background: "#111827", color: "#f1f5f9", fontSize: 14 };

  return (
    <main style={page}>
      <div style={{ ...row, marginBottom: 10 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800 }}>Proveedores</h1>
        <button style={btn("#2563eb")} onClick={() => setCreating(true)}>Nuevo</button>
      </div>

      {err && (
        <div style={{ ...card, background: "#1f2937", color: "#fecaca", borderColor: "#7f1d1d" }}>
          {err}
        </div>
      )}

      {loading ? (
        <div style={card}>Cargando...</div>
      ) : suppliers.length === 0 ? (
        <div style={card}>No hay proveedores todavía.</div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {suppliers.map((s) => (
            <section key={s.id} style={card}>
              <div style={row}>
                <div style={{ fontWeight: 700 }}>{s.name}</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Link href={`/admin/suppliers/${s.id}`} style={btnGhost}>Detalle</Link>
                  <Link href={`/admin/suppliers/${s.id}/edit`} style={btnGhost}>Editar</Link>
                  <button style={btn("#dc2626")} onClick={() => deleteSupplier(s.id)}>Borrar</button>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Modal crear */}
      {creating && (
        <div
          onClick={() => setCreating(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", padding: 12 }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ ...card, width: "100%", maxWidth: 520 }}>
            <div style={{ fontWeight: 800, marginBottom: 4 }}>Nuevo proveedor</div>
            <label style={{ display: "grid", gap: 6 }}>
              Nombre
              <input style={input} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              CUIT
              <input style={input} value={form.cuit} onChange={(e) => setForm((f) => ({ ...f, cuit: e.target.value }))} />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ display: "grid", gap: 6 }}>
                Banco
                <input style={input} value={form.bankName} onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))} />
              </label>
              <label style={{ display: "grid", gap: 6 }}>
                Cuenta
                <input style={input} value={form.bankAccount} onChange={(e) => setForm((f) => ({ ...f, bankAccount: e.target.value }))} />
              </label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ display: "grid", gap: 6 }}>
                Teléfono
                <input style={input} value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              </label>
              <label style={{ display: "grid", gap: 6 }}>
                Email
                <input style={input} value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button style={btnGhost} onClick={() => setCreating(false)}>Cancelar</button>
              <button style={btn("#16a34a")} onClick={createSupplier}>Guardar</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
