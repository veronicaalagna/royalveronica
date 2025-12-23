import BackToAdmin from "../../../components/BackToAdmin";
import { prisma } from "@/lib/prisma";
import EditForm from "./EditForm";
const bpsToPct = (bps: number | null | undefined) => Number(bps || 0) / 100;

export default async function PlanDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const p = await prisma.financingPlan.findUnique({ where: { id } });
  if (!p)
    return (
      <main style={{ padding: 16 }}>
        <h1>No encontrado</h1>
      </main>
    );

  return (
    <main style={{ padding: 16, maxWidth: 700, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>
        Editar plan
      </h1>
      <EditForm
        plan={{
          id: p.id,
          name: p.name,
          installments: p.installments,
          interestPct: bpsToPct(p.interestBps),
          minDownPct: bpsToPct(p.minDownPctBps),
          active: p.active,
        }}
      />
    </main>
  );
}
