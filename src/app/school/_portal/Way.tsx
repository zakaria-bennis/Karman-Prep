"use client";
// A link inside the school portal. Its page is read as soon as the pointer or a finger reaches it, so
// it is usually ready by the press; and the press shows at once, before the next page is here.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";

export function Way({
  href,
  className,
  label,
  style,
  data,
  children,
}: {
  href: string;
  className?: string;
  /** What a screen reader hears, when the words inside do not say it. */
  label?: string;
  style?: CSSProperties;
  /** The kind of work it leads to, which gives it its color (Pieces.tsx). */
  data?: { kind?: string };
  children: ReactNode;
}) {
  const router = useRouter();
  const read = useRef(false);
  const [going, setGoing] = useState(false);
  const ready = () => {
    if (read.current) return;
    read.current = true;
    router.prefetch(href, { kind: "full" as never });
  };
  return (
    <Link
      href={href}
      prefetch={false}
      className={className}
      aria-label={label}
      style={style}
      data-kind={data?.kind}
      data-going={going || undefined}
      onPointerEnter={ready}
      onPointerDown={ready}
      onFocus={ready}
      onNavigate={() => setGoing(true)}
    >
      {children}
    </Link>
  );
}
