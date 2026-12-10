import * as React from "react";
import { Pencil, RotateCcw, Sparkles } from "lucide-react";
import type { ProjectFiles } from "@/lib/api";
import {
  EXPLORER_BACKGROUNDS,
  EXPLORER_CHARACTERS,
  defaultExplorerOptions,
  explorerTemplate,
  type ExplorerOptions,
} from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { CodeEditor, type EditorFile } from "@/components/CodeEditor";
import { cn } from "@/lib/utils";

interface ExplorerBuilderProps {
  files: ProjectFiles;
  onChange: (files: ProjectFiles) => void;
}

function OptionRow({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-base font-bold">{title}</p>
      <p className="mb-3 text-sm text-muted-foreground">{hint}</p>
      {children}
    </div>
  );
}

export function ExplorerBuilder({ files, onChange }: ExplorerBuilderProps) {
  const [options, setOptions] = React.useState<ExplorerOptions>(defaultExplorerOptions);
  const [showCode, setShowCode] = React.useState(false);
  const [generated, setGenerated] = React.useState<ProjectFiles>(() =>
    explorerTemplate(defaultExplorerOptions),
  );
  const [activeFile, setActiveFile] = React.useState<EditorFile>("js");

  function apply(next: ExplorerOptions) {
    setOptions(next);
    const nextFiles = explorerTemplate(next);
    setGenerated(nextFiles);
    onChange(nextFiles);
  }

  function updateRules(key: keyof ExplorerOptions["rules"], value: boolean) {
    apply({ ...options, rules: { ...options.rules, [key]: value } });
  }

  return (
    <div className="scrollbar-thin h-full overflow-y-auto p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-primary" />
          <div>
            <p className="font-bold">Guided builder</p>
            <p className="text-sm text-muted-foreground">
              Change a setting and the code updates for you.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => apply(defaultExplorerOptions)}>
            <RotateCcw className="size-4" />
            Start over
          </Button>
          <Button
            variant={showCode ? "default" : "outline"}
            size="sm"
            onClick={() => setShowCode((value) => !value)}
            aria-pressed={showCode}
          >
            <Pencil className="size-4" />
            {showCode ? "Hide code" : "Show code"}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <OptionRow title="Background colour" hint="Pick the world your character plays in.">
          <div className="flex flex-wrap gap-2">
            {EXPLORER_BACKGROUNDS.map((bg) => (
              <button
                key={bg.value}
                type="button"
                onClick={() => apply({ ...options, background: bg.value })}
                aria-pressed={options.background === bg.value}
                className={cn(
                  "focus-ring touch-target flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-semibold",
                  options.background === bg.value
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/40",
                )}
              >
                <span
                  className="size-6 rounded-md border border-black/20"
                  style={{ backgroundColor: bg.value }}
                  aria-hidden
                />
                {bg.label}
              </button>
            ))}
          </div>
        </OptionRow>

        <OptionRow title="Your character" hint="Who is exploring today?">
          <div className="flex flex-wrap gap-2">
            {EXPLORER_CHARACTERS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => apply({ ...options, character: emoji })}
                aria-pressed={options.character === emoji}
                className={cn(
                  "focus-ring touch-target flex size-12 items-center justify-center rounded-xl border-2 text-2xl",
                  options.character === emoji
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/40",
                )}
              >
                {emoji}
              </button>
            ))}
          </div>
        </OptionRow>

        <div className="grid gap-3 sm:grid-cols-2">
          <OptionRow title={`Speed: ${options.speed}`} hint="How fast the character moves.">
            <Label htmlFor="explorer-speed" className="sr-only">
              Speed
            </Label>
            <Slider
              id="explorer-speed"
              min={1}
              max={10}
              step={1}
              value={[options.speed]}
              onValueChange={([value]) => apply({ ...options, speed: value })}
            />
          </OptionRow>

          <OptionRow title={`Gravity: ${options.gravity}`} hint="How strongly the ground pulls down.">
            <Label htmlFor="explorer-gravity" className="sr-only">
              Gravity
            </Label>
            <Slider
              id="explorer-gravity"
              min={1}
              max={10}
              step={1}
              value={[options.gravity]}
              onValueChange={([value]) => apply({ ...options, gravity: value })}
            />
          </OptionRow>
        </div>

        <OptionRow title={`Character size: ${options.size}`} hint="Make your hero big or small.">
          <Label htmlFor="explorer-size" className="sr-only">
            Character size
          </Label>
          <Slider
            id="explorer-size"
            min={24}
            max={64}
            step={4}
            value={[options.size]}
            onValueChange={([value]) => apply({ ...options, size: value })}
          />
        </OptionRow>

        <OptionRow title="Game rules" hint="Turn parts of the game on or off.">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2">
              <Label htmlFor="rule-jump" className="text-sm">
                Jumping
              </Label>
              <Switch
                id="rule-jump"
                checked={options.rules.jump}
                onCheckedChange={(value) => updateRules("jump", value)}
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2">
              <Label htmlFor="rule-coins" className="text-sm">
                Collect coins
              </Label>
              <Switch
                id="rule-coins"
                checked={options.rules.coins}
                onCheckedChange={(value) => updateRules("coins", value)}
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2">
              <Label htmlFor="rule-walls" className="text-sm">
                Bounce off walls
              </Label>
              <Switch
                id="rule-walls"
                checked={options.rules.walls}
                onCheckedChange={(value) => updateRules("walls", value)}
              />
            </div>
          </div>
        </OptionRow>

        {showCode ? (
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="border-b border-border bg-muted px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Your generated code (read only)
            </div>
            <div className="h-64">
              <CodeEditor
                files={generated}
                active={activeFile}
                onActiveChange={setActiveFile}
                onChange={() => undefined}
                readOnly
              />
            </div>
          </div>
        ) : null}

        <p className="px-1 text-xs text-muted-foreground">
          Tip: when you change a control, your code is replaced with a fresh version. Copy
          anything you want to keep into the Builder first.
        </p>
        <p className="sr-only">Current code has {files.html.length} characters.</p>
      </div>
    </div>
  );
}
