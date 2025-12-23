// app/admin/products/page.tsx
export const dynamic = "force-dynamic";

import prisma from "@/lib/prisma";
import Link from "next/link";

export default async function ProductsPage() {
  // Siempre consulta en vivo
  const products = await prisma.product.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, sku: true, listPrice: true },
  });

  return (
    <main className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Productos</h1>
        <div className="space-x-2">
          <Link className="btn btn-primary" href="/admin/products/new">
            Nuevo producto
          </Link>
          <Link className="btn" href="/admin/products/import">
            Importar CSV
          </Link>
        </div>
      </div>

      {products.length === 0 ? (
        <p className="text-sm text-gray-500">No hay productos cargados.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left border-b">
                <th className="py-2 pr-4">Nombre</th>
                <th className="py-2 pr-4">SKU</th>
                <th className="py-2 pr-4">Precio Lista</th>
                <th className="py-2 pr-4">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b">
                  <td className="py-2 pr-4">{p.name}</td>
                  <td className="py-2 pr-4">{p.sku}</td>
                  <td className="py-2 pr-4">
                    {typeof p.listPrice === "number"
                      ? p.listPrice.toLocaleString("es-AR", {
                          style: "currency",
                          currency: "ARS",
                          maximumFractionDigits: 0,
                        })
                      : "-"}
                  </td>
                  <td className="py-2 pr-4">
                    <Link
                      className="text-blue-600 hover:underline"
                      href={`/admin/products/${p.id}`}
                    >
                      Editar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
