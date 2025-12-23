"use client";
import Link from "next/link";

export default function BackToAdmin() {
  return (
    <div style={{ marginBottom: 10 }}>
      <Link href="/admin" className="btn btn-secondary">Volver</Link>
    </div>
  );
}