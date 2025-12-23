import Link from "next/link";
import NewSellerForm from "../NewSellerForm";

export default function NewSellerPage(){
  return (
    <main className="container" style={{display:"grid", gap:12}}>
      
      <div className="toolbar">
        <Link href="/admin/sellers" className="btn btn-secondary">← Volver</Link>
        <h1 style={{fontSize:24, fontWeight:700, margin:0}}>Nuevo vendedor</h1>
      </div>
      <div className="card" style={{padding:12}}>
        <NewSellerForm />
      </div>
    </main>
  );
}