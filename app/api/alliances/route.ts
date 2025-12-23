import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const pctToBps = (pct:number)=> Math.round((Number(pct)||0)*100);
const bpsToPct = (bps:number|null|undefined)=> (Number(bps||0)/100);

export async function GET() {
  const rows = await prisma.alliance.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(rows.map(a=>({
    id:a.id, name:a.name, phone:a.phone, email:a.email, commissionPct: bpsToPct(a.commissionBps)
  })));
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(()=> ({}));
  const name = String(b.name||"").trim();
  if (!name) return NextResponse.json({ error:"Nombre requerido" }, { status: 400 });

  const data:any = { name };
  if ("phone" in b) data.phone = b.phone===null? null: String(b.phone??"");
  if ("email" in b) data.email = b.email===null? null: String(b.email??"");
  if ("commissionPct" in b) data.commissionBps = pctToBps(Number(b.commissionPct));
  else if ("commissionBps" in b) data.commissionBps = Number(b.commissionBps)||0;

  const a = await prisma.alliance.create({ data });
  return NextResponse.json({ id:a.id }, { status: 201 });
}