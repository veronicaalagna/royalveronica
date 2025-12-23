"use client";
import BackToAdmin from "../../../components/BackToAdmin";
import { useState } from "react";

export default function ProductsImportPage() {
  const [result, setResult] = useState<any>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setResult({ loading: true });
    const res = await fetch("/api/products/import", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    setResult({ status: res.status, ...json });
  }

  return (
    <main style={{padding:16, maxWidth: 900, margin:"0 auto"}}>
      
      <h1 style={{fontSize:24, fontWeight:700, margin:"8px 0 16px"}}>Importar productos</h1>

      <form onSubmit={onSubmit} style={{display:"grid", gap:12}}>
        <div style={{display:"grid", gap:8}}>
          <label>Nombre de columna para <b>Nombre</b></label>
          <input name="col_name" placeholder="ej: Nombre" required defaultValue="Nombre" />
        </div>
        <div style={{display:"grid", gap:8}}>
          <label>Nombre de columna para <b>SKU</b></label>
          <input name="col_sku" placeholder="ej: SKU" required defaultValue="SKU" />
        </div>
        <div style={{display:"grid", gap:8}}>
          <label>Nombre de columna para <b>Costo</b></label>
          <input name="col_cost" placeholder="ej: Costo" required defaultValue="Costo" />
        </div>
        <div style={{display:"grid", gap:8}}>
          <label>Nombre de columna para <b>Precio</b></label>
          <input name="col_price" placeholder="ej: Precio" required defaultValue="Precio" />
        </div>

        <div style={{display:"grid", gap:8, marginTop:8}}>
          <label>Archivo (.csv o .xlsx)</label>
          <input type="file" name="file" accept=".csv,.xlsx" required />
        </div>

        <button className="btn btn-primary" type="submit">Importar</button>
      </form>

      {result?.loading && <p style={{marginTop:16}}>ProcesandoAaA¦</p>}
      {result && !result.loading && (
        <div style={{marginTop:16}}>
          <h3 style={{margin:"8px 0"}}>Resultado</h3>
          <pre style={{whiteSpace:"pre-wrap", background:"#0b1220", color:"#d8e1ff", padding:12, borderRadius:8}}>
{JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </main>
  );
}
