import Link from "next/link";
import NewAllianceForm from "../NewAllianceForm";

export default function NewAlliancePage(){
  return (
    <main className="container" style={{display:"grid", gap:12}}>
      
      <div className="toolbar">
        <Link href="/admin/alliances" className="btn btn-secondary">← Volver</Link>
        <h1 style={{fontSize:24, fontWeight:700, margin:0}}>Nueva alianza</h1>
      </div>
      <div className="card" style={{padding:12}}>
        <NewAllianceForm />
      </div>
    </main>
  );
}