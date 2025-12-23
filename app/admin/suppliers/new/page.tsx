import Link from "next/link";
import NewSupplierForm from "../NewSupplierForm";

export default function NewSupplierPage(){
  return (
    <main className="container" style={{display:"grid", gap:12}}>
      
      <div className="toolbar">
        <Link href="/admin/suppliers" className="btn btn-secondary">← Volver</Link>
        <h1 style={{fontSize:24, fontWeight:700, margin:0}}>Nuevo proveedor</h1>
      </div>
      <div className="card" style={{padding:12}}>
        <NewSupplierForm />
      </div>
    </main>
  );
}