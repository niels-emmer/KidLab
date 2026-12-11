import * as React from "react";
import { Pencil, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import type { ProjectFiles } from "@/lib/api";
import { getTemplate, type KnobSpec } from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { CodeEditor, type EditorFile } from "@/components/CodeEditor";
import { cn } from "@/lib/utils";

type KnobValue = string | number | boolean;
type KnobValues = Record<string, KnobValue>;

interface TemplateBuilderProps {
  templateId: string;
  files: ProjectFiles;
  onChange: (files: ProjectFiles) => void;
  /**
   * Called once, before the first knob regeneration in a session, so the
   * current project is saved to the Time Machine before it is replaced.
   */
  onBeforeGenerate?: () => Promise<void>;
}

function defaultsFor(specs: KnobSpec[]): KnobValues {
  const values: KnobValues = {};
  for (const spec of specs) values[spec.id] = spec.default;
  return values;
}

/**
 * The Explorer "make it your own" panel. It is driven entirely by the opened
 * template's own `knobs` schema — a template without one gets a friendly
 * "no settings" message and never another template's controls.
 */
export function TemplateBuilder({
  templateId,
  files,
  onChange,
  onBeforeGenerate,
}: TemplateBuilderProps) {
  const template = getTemplate(templateId);
  const knobs = template?.knobs;

  const [values, setValues] = React.useState<KnobValues>(() =>
    knobs ? defaultsFor(knobs.specs) : {},
  );
  const [showCode, setShowCode] = React.useState(false);
  const [activeFile, setActiveFile] = React.useState<EditorFile>("js");
  const [generated, setGenerated] = React.useState<ProjectFiles | null>(null);
  const [status, setStatus] = React.useState<"idle" | "snapshotting" | "error">("idle");
  const snapshotDone = React.useRef(false);
  const snapshot = React.useRef<Promise<void> | null>(null);

  React.useEffect(() => {
    setValues(knobs ? defaultsFor(knobs.specs) : {});
    setGenerated(null);
    snapshotDone.current = false;
    snapshot.current = null;
    // Re-initialise only when the opened project's template changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);

  if (!knobs) {
    return (
      <div className="h-full overflow-y-auto p-4">
        <div className="mx-auto max-w-xl rounded-2xl border-2 border-dashed border-border bg-card p-8 text-center">
          <SlidersHorizontal className="mx-auto mb-3 size-8 text-muted-foreground" />
          <p className="text-xl font-extrabold">No settings here</p>
          <p className="mt-1 text-[15px] text-muted-foreground">
            This project doesn't have any settings. Open Builder to change the code.
          </p>
        </div>
      </div>
    );
  }

  async function regenerate(next: KnobValues) {
    if (!knobs) return;
    if (!snapshotDone.current && onBeforeGenerate) {
      setStatus("snapshotting");
      try {
        // Share one in-flight snapshot across concurrent regenerations (e.g. a
        // slider drag firing on every step) so only one version row is created.
        snapshot.current ??= onBeforeGenerate();
        await snapshot.current;
        snapshotDone.current = true;
        setStatus("idle");
      } catch {
        // Allow a retry: drop the rejected promise instead of reusing it.
        snapshot.current = null;
        setStatus("error");
        return;
      }
    }
    setValues(next);
    const nextFiles = knobs.generate(next);
    setGenerated(nextFiles);
    onChange(nextFiles);
  }

  function renderSpec(spec: KnobSpec) {
    if (spec.kind === "toggle") {
      return (
        <label
          key={spec.id}
          htmlFor={`knob-${spec.id}`}
          className="flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card px-4 py-3"
        >
          <span>
            <span className="block text-lg font-extrabold">{spec.label}</span>
            <span className="block text-[15px] text-muted-foreground">{spec.hint}</span>
          </span>
          <Switch
            id={`knob-${spec.id}`}
            checked={Boolean(values[spec.id])}
            onCheckedChange={(checked) => void regenerate({ ...values, [spec.id]: checked })}
          />
        </label>
      );
    }

    return (
      <div key={spec.id} className="rounded-2xl border-2 border-border bg-card p-5">
        <p className="text-lg font-extrabold">
          {spec.kind === "slider" ? `${spec.label}: ${values[spec.id]}` : spec.label}
        </p>
        <p className="mb-3 text-[15px] text-muted-foreground">{spec.hint}</p>
        {spec.kind === "choice" ? (
          <div className="flex flex-wrap gap-2">
            {spec.options.map((option) => {
              const selected = values[spec.id] === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => void regenerate({ ...values, [spec.id]: option.value })}
                  aria-pressed={selected}
                  className={cn(
                    "focus-ring flex min-h-14 items-center gap-2 rounded-2xl border-2 px-4 py-2 text-[15px] font-bold",
                    selected ? "border-primary bg-primary/10" : "border-border hover:border-primary/40",
                  )}
                >
                  {option.swatch ? (
                    <span
                      className="size-8 rounded-lg border border-black/20"
                      style={{ backgroundColor: option.swatch }}
                      aria-hidden
                    />
                  ) : null}
                  {option.label}
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <Label htmlFor={`knob-${spec.id}`} className="sr-only">
              {spec.label}
            </Label>
            <Slider
              id={`knob-${spec.id}`}
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={[Number(values[spec.id])]}
              onValueChange={([value]) => void regenerate({ ...values, [spec.id]: value })}
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="scrollbar-thin h-full overflow-y-auto p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-primary" />
          <div>
            <p className="text-xl font-extrabold">Make it your own</p>
            <p className="text-[15px] text-muted-foreground">
              Change a setting and the code updates for you.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void regenerate(defaultsFor(knobs.specs))}>
            <RotateCcw className="size-4" />
            Start over
          </Button>
          <Button
            variant={showCode ? "default" : "outline"}
            onClick={() => setShowCode((value) => !value)}
            aria-pressed={showCode}
          >
            <Pencil className="size-4" />
            {showCode ? "Hide code" : "Show code"}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {knobs.specs.map(renderSpec)}

        {showCode ? (
          <div className="overflow-hidden rounded-2xl border-2 border-border">
            <div className="border-b border-border bg-muted px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
              Your code (read only)
            </div>
            <div className="h-64">
              <CodeEditor
                files={generated ?? files}
                active={activeFile}
                onActiveChange={setActiveFile}
                onChange={() => undefined}
                readOnly
              />
            </div>
          </div>
        ) : null}

        {status === "snapshotting" ? (
          <p className="px-1 text-sm font-bold text-muted-foreground">Saving a copy…</p>
        ) : status === "error" ? (
          <p className="px-1 text-sm font-bold text-destructive">
            Couldn't save a safety copy, so nothing was changed. Please try again.
          </p>
        ) : (
          <p className="px-1 text-xs text-muted-foreground">
            We save a copy of your project in Time Machine before your first change, so you can
            always go back.
          </p>
        )}
      </div>
    </div>
  );
}
