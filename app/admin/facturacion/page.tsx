// app/admin/facturacion/page.tsx
export const dynamic = "force-dynamic";
export const revalidate = 0;

import { redirect } from "next/navigation";

export default function FacturacionHome() {
  redirect("/admin/facturacion/clientes");
}
