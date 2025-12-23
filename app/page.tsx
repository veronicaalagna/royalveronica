import Link from "next/link";

export default function Home() {
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-4">Royal Mobile</h1>
      <div className="flex flex-col gap-3">
        <Link href="/admin" className="btn btn-primary">
          Ir al panel
        </Link>
        <Link href="/admin/orders" className="btn btn-secondary">
          Órdenes
        </Link>
        <Link href="/admin/products" className="btn btn-secondary">
          Productos
        </Link>
        <Link href="/admin/suppliers" className="btn btn-secondary">
          Proveedores
        </Link>
      </div>
    </main>
  );
}
