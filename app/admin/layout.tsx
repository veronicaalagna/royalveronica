// app/admin/layout.tsx
import type { ReactNode } from 'react';
import Link from 'next/link';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div style={{ padding: 8 }}>
        <Link href="/admin" className="btn btn-secondary">← Volver</Link>
      </div>
      {children}
    </>
  );
}