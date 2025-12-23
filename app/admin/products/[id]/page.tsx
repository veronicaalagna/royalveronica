import Link from "next/link";
import { prisma } from "@/lib/prisma";
import ProductEditForm from "./ProductEditForm";
export default async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await prisma.product.findUnique({ where: { id } });
  if (!p) return <main style={{padding:16}}>
  
<h1>No encontrado</h1></main>;

  return (
    <main style={{padding:16, maxWidth:700, margin:"0 auto"}}>
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12}}>
        <h1 style={{fontSize:22, fontWeight:700, margin:0}}>Editar producto</h1>
        <Link href="/admin/products" className="btn btn-secondary">← Volver</Link>
      </div>
      <ProductEditForm initial={p}/>
    </main>
  );
}