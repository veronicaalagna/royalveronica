"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewSupplierForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [cuit, setCuit] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          cuit: cuit || null,
          phone: phone || null,
          email: email || null,
          address: address || null,
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || "HTTP error");
      }
      router.push("/admin/suppliers");
      router.refresh?.();
    } catch (err) {
      console.error(err);
      alert("No se pudo crear el proveedor.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form-grid">
      <div className="field">
        <span className="label">Nombre</span>
        <input
          className="input"
          placeholder="Razón social / Nombre"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div className="field">
        <span className="label">CUIT</span>
        <input
          className="input"
          placeholder="CUIT"
          value={cuit}
          onChange={(e) => setCuit(e.target.value)}
        />
      </div>

      <div className="field">
        <span className="label">Teléfono</span>
        <input
          className="input"
          placeholder="Teléfono"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>

      <div className="field">
        <span className="label">Email</span>
        <input
          type="email"
          className="input"
          placeholder="proveedor@dominio.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="field">
        <span className="label">Dirección</span>
        <input
          className="input"
          placeholder="Dirección"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
      </div>

      <div className="row-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Guardando..." : "Guardar"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => router.back()}>
          Cancelar
        </button>
      </div>
    </form>
  );
}