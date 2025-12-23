import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const pctToBps = (pct:number)=> Math.round((Number(pct)||0)*100);
const bpsToPct = (bps:number|null|undefined)=> (Number(bps||0)/100);

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await prisma.alliance.findUnique({ where: { id } });
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    id:a.id, name:a.name, phone:a.phone, email:a.email, commissionPct: bpsToPct(a.commissionBps),
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await req.json().catch(()=> ({}));
  const data:any = {};
  if (typeof b.name === "string") data.name = String(b.name).trim();
  if ("phone" in b) data.phone = b.phone===null? null: String(b.phone??"");
  if ("email" in b) data.email = b.email===null? null: String(b.email??"");
  if ("commissionPct" in b) data.commissionBps = pctToBps(Number(b.commissionPct));
  if ("commissionBps" in b) data.commissionBps = Number(b.commissionBps);

  const u = await prisma.alliance.update({ where: { id }, data });
  return NextResponse.json({
    id:u.id, name:u.name, phone:u.phone, email:u.email, commissionPct: bpsToPct(u.commissionBps),
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.alliance.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}