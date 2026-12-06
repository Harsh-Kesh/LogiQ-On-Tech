import Link from "next/link";
import Logo, { BRAND_NAME } from "@/components/site/Logo";

/** Logo linking home — used by the console sidebar and mobile header. */
export default function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className="inline-flex items-center" aria-label={`${BRAND_NAME} home`}>
      <Logo className={className} />
    </Link>
  );
}
