import Link from "next/link";
import Logo from "@/components/site/Logo";

/** Logo linking home — used by the dashboard header. */
export default function Brand({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <Link href="/" className="group inline-flex items-center" aria-label="Logiqon home">
      <Logo tone={tone} />
    </Link>
  );
}
