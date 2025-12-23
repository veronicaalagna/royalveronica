import Link from "next/link";

export default function BackToAdmin({
  href = "/admin",
  label = "← Volver",
}: { href?: string; label?: string }) {
  return (
    <Link href={href} className="btn btn-secondary">
      {label}
    </Link>
  );
}
