import Link from "next/link";
import NewClientForm from "../NewClientForm";

export default function NewClientPage(){
  return (
    <main className="container" style={{display:"grid", gap:12}}>
      
      <div className="toolbar">
        <Link href="/admin/clients" className="btn btn-secondary">← Volver</Link>
        <h1 style={{fontSize:24, fontWeight:700, margin:0}}>Nuevo cliente</h1>
      </div>
      <div className="card" style={{padding:12}}>
        <NewClientForm />
      </div>
    </main>
  );
}