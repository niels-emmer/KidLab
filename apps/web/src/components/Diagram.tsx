import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LessonDiagram } from "@/lib/api";

export function Diagram({
  diagram,
  className,
}: {
  diagram: LessonDiagram;
  className?: string;
}) {
  const hasSteps = Array.isArray(diagram.steps) && diagram.steps.length > 0;
  const nodes = diagram.nodes ?? [];
  const edges = diagram.edges ?? [];

  if (!hasSteps && nodes.length === 0) return null;

  return (
    <figure
      className={cn(
        "rounded-xl border border-border bg-card p-5 shadow-sm",
        className,
      )}
      aria-label={diagram.title ?? "Lesson diagram"}
    >
      {diagram.title ? (
        <figcaption className="mb-4 text-sm font-bold uppercase tracking-wide text-muted-foreground">
          {diagram.title}
        </figcaption>
      ) : null}

      {hasSteps ? (
        <ol className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {diagram.steps!.map((step, index) => (
            <li key={`${step}-${index}`} className="flex items-center gap-2">
              <span className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {index + 1}
                </span>
                {step}
              </span>
              {index < diagram.steps!.length - 1 ? (
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}

      {nodes.length > 0 ? (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            {nodes.map((node) => (
              <span
                key={node.id}
                className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-semibold text-foreground"
              >
                {node.label}
              </span>
            ))}
          </div>
          {edges.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {edges.map((edge, index) => {
                const from = nodes.find((n) => n.id === edge.from)?.label ?? edge.from;
                const to = nodes.find((n) => n.id === edge.to)?.label ?? edge.to;
                return (
                  <li
                    key={`${edge.from}-${edge.to}-${index}`}
                    className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
                  >
                    <span className="font-semibold text-foreground">{from}</span>
                    <ArrowRight className="size-3.5" aria-hidden />
                    <span className="font-semibold text-foreground">{to}</span>
                    {edge.label ? <span className="italic">— {edge.label}</span> : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </figure>
  );
}
