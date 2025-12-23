"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewClientForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [zip, setZip] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone, documentNo, email, address, zip }),
      });
      if (res.ok) {
        router.push("/admin/clients");
      } else {
        const t = await res.text().catch(() => "");
        alert("No se pudo crear el cliente. " + t);
        setBusy(false);
      }
    } catch (err) {
      console.error(err);
      alert("Error de red al crear el cliente.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form-grid" style={{ maxWidth: 640 }}>
      <div className="field">
        <span className="label">Nombre completo</span>
        <input
          className="input"
          placeholder="Nombre y apellido"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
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
        <span className="label">Documento</span>
        <input
          className="input"
          placeholder="DNI / CUIT"
          value={documentNo}
          onChange={(e) => setDocumentNo(e.target.value)}
        />
      </div>

      <div className="field">
        <span className="label">Email</span>
        <input
          type="email"
          className="input"
          placeholder="correo@dominio.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="field">
        <span className="label">Dirección</span>
        <input
          className="input"
          placeholder="Calle y número"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
      </div>

      <div className="field">
        <span className="label">Código Postal</span>
        <input
          className="input"
          placeholder="CP"
          value={zip}
          onChange={(e) => setZip(e.target.value)}
        />
      </div>

      <div style={{ marginTop: 12 }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Guardando..." : "Crear cliente"}
        </button>
      </div>
    </form>
  );
}