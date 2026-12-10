import { cn } from "@/lib/utils";

export type ByteState = "idle" | "cheer" | "think" | "oops";

const LABELS: Record<ByteState, string> = {
  idle: "Byte, your friendly helper",
  cheer: "Byte is cheering",
  think: "Byte is thinking",
  oops: "Byte looks puzzled",
};

export function Byte({
  state = "idle",
  className,
  label,
}: {
  state?: ByteState;
  className?: string;
  label?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={label ?? LABELS[state]}
      className={cn("size-28 shrink-0", className)}
    >
      <path
        d="M60 12c26 0 44 15 44 37 0 12-5 21-13 27 3 9-2 17-10 19-7 2-13-1-17-5-5 3-12 3-18 1-8-3-11-11-9-19C24 64 16 57 16 47c0-22 18-35 44-35Z"
        fill="hsl(var(--accent-mint))"
      />
      <path d="M60 12V5" stroke="#0B4A30" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="4" r="5" fill="hsl(var(--accent-sunshine))" stroke="#C58A00" strokeWidth="2" />
      {state === "cheer" ? (
        <>
          <path d="M40 50c2-4 8-4 10 0" stroke="#0B1020" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M70 50c2-4 8-4 10 0" stroke="#0B1020" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M47 67c5 10 21 10 26 0Z" fill="#0B1020" />
          <path d="M23 30l-6-5M97 30l6-5M18 55l-7 1M102 55l7 1" stroke="#FFC53D" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : state === "think" ? (
        <>
          <circle cx="46" cy="49" r="7" fill="#0B1020" />
          <circle cx="74" cy="49" r="7" fill="#0B1020" />
          <circle cx="49" cy="46" r="2.2" fill="#fff" />
          <circle cx="77" cy="46" r="2.2" fill="#fff" />
          <path d="M52 71c4 2 12 2 16 0" stroke="#0B1020" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : state === "oops" ? (
        <>
          <circle cx="46" cy="50" r="7" fill="#0B1020" />
          <circle cx="74" cy="50" r="7" fill="#0B1020" />
          <path d="M51 73c3-5 6-5 9 0s6 5 9 0" stroke="#0B1020" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="46" cy="49" r="7" fill="#0B1020" />
          <circle cx="74" cy="49" r="7" fill="#0B1020" />
          <circle cx="48.5" cy="46" r="2.2" fill="#fff" />
          <circle cx="76.5" cy="46" r="2.2" fill="#fff" />
          <path d="M50 68c4 6 16 6 20 0" stroke="#0B1020" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      )}
      <circle cx="33" cy="62" r="6" fill="hsl(var(--accent-coral))" opacity="0.65" />
      <circle cx="87" cy="62" r="6" fill="hsl(var(--accent-coral))" opacity="0.65" />
      <path d="M44 90c4 4 9 6 16 6s12-2 16-6" stroke="#18B476" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
