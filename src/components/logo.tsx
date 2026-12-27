import Link from "next/link";

/** Four rising steps, like a cumulative chart. */
export function Logo({ href }: { href: string }) {
  return (
    <Link href={href} className="brand pill">
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden>
        <circle cx="16" cy="16" r="16" fill="var(--green)" />
        <path d="M8 23v-4h5v-4h5v-4h6" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      LockedIn
    </Link>
  );
}
