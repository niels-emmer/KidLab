import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  api,
  type ChallengeCheckResponse,
  type HtmlLabNode,
  type HtmlLabPuzzle,
  type HtmlLabStyle,
  type HtmlLabZone,
  type ProjectFiles,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ReadAloud } from "@/components/ReadAloud";
import { SandboxPreview } from "@/components/SandboxPreview";
import { useProfile } from "@/contexts/ProfileProvider";
import { cn } from "@/lib/utils";

const EMPTY_FILES: ProjectFiles = { html: "", css: "", js: "" };

interface HtmlBoxPuzzleProps {
  slug: string;
  puzzle: HtmlLabPuzzle;
  checkSignal: number;
  onResult: (result: ChallengeCheckResponse | null) => void;
}

interface Placement {
  uid: string;
  chipId: string;
  tag: string;
  text?: string;
  src?: string;
}

type Placements = Record<string, Placement[]>;
type ZoneStyles = Record<string, HtmlLabStyle>;

interface Snapshot {
  placements: Placements;
  zoneStyles: ZoneStyles;
}

const SWATCHES: Array<{ id: string; label: string; css: string }> = [
  { id: "sunshine", label: "Sunshine", css: "hsl(42 100% 62%)" },
  { id: "coral", label: "Coral", css: "hsl(17 100% 64%)" },
  { id: "mint", label: "Mint", css: "hsl(154 69% 55%)" },
  { id: "sky", label: "Sky", css: "hsl(194 85% 62%)" },
  { id: "grape", label: "Grape", css: "hsl(252 100% 68%)" },
  { id: "bubblegum", label: "Bubblegum", css: "hsl(332 100% 68%)" },
];

const SIZES: Array<{ id: string; label: string }> = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "large", label: "Large" },
];

function emptyPlacements(zones: HtmlLabZone[]): Placements {
  const out: Placements = {};
  for (const zone of zones) out[zone.id] = [];
  return out;
}

/** Build the submitted tree from the fixed page boxes plus the learner's chips. */
function buildTree(zones: HtmlLabZone[], placements: Placements, zoneStyles: ZoneStyles): HtmlLabNode[] {
  function childrenOf(zoneId: string): HtmlLabNode[] {
    const nodes: HtmlLabNode[] = (placements[zoneId] ?? []).map((placement) => ({
      id: placement.uid,
      tag: placement.tag,
      ...(placement.text !== undefined ? { text: placement.text } : {}),
      ...(placement.src ? { src: placement.src } : {}),
    }));
    for (const zone of zones.filter((candidate) => candidate.parentZoneId === zoneId)) {
      const style = zoneStyles[zone.id];
      const node: HtmlLabNode = { id: zone.id, tag: zone.tag, children: childrenOf(zone.id) };
      if (style && (style.background || style.size)) node.style = style;
      nodes.push(node);
    }
    return nodes;
  }
  const root = zones.find((zone) => !zone.parentZoneId);
  return root ? childrenOf(root.id) : [];
}

function goalText(puzzle: HtmlLabPuzzle): string {
  return puzzle.goal.assertions
    .map((assertion) => assertion.label)
    .filter((label): label is string => Boolean(label))
    .join(". ");
}

/**
 * "HTML is boxes": drag element chips into page boxes, or tap a chip and then a
 * box. The server validates the tree, renders the sanitized preview, and grades
 * the assertions. The real tags stay behind a Builder-only peek.
 */
export function HtmlBoxPuzzle({ slug, puzzle, checkSignal, onResult }: HtmlBoxPuzzleProps) {
  const { isExplorer } = useProfile();
  const [placements, setPlacements] = React.useState<Placements>(() => emptyPlacements(puzzle.zones));
  const [zoneStyles, setZoneStyles] = React.useState<ZoneStyles>({});
  const [history, setHistory] = React.useState<Snapshot[]>([]);
  const [selectedChip, setSelectedChip] = React.useState<string | null>(null);
  const [selectedNode, setSelectedNode] = React.useState<{ zoneId: string; uid: string } | null>(null);
  const [dragOverZone, setDragOverZone] = React.useState<string | null>(null);
  const [styleTarget, setStyleTarget] = React.useState<string>(
    () => puzzle.styles?.zoneIds.find((id) => puzzle.zones.find((zone) => zone.id === id && zone.tag !== "body")) ??
      puzzle.styles?.zoneIds[0] ??
      "",
  );
  const [showPeek, setShowPeek] = React.useState(false);
  const [preview, setPreview] = React.useState<{ html: string; css: string; peek: string }>({
    html: "",
    css: "",
    peek: "",
  });
  const [previewBusy, setPreviewBusy] = React.useState(true);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const uidRef = React.useRef(0);
  const tree = React.useMemo(() => buildTree(puzzle.zones, placements, zoneStyles), [puzzle.zones, placements, zoneStyles]);
  const treeSignature = JSON.stringify(tree);
  const treeRef = React.useRef(tree);
  treeRef.current = tree;

  const rootZone = puzzle.zones.find((zone) => !zone.parentZoneId) ?? null;
  const placedCount = Object.values(placements).reduce((total, items) => total + items.length, 0);

  function resetAll() {
    setPlacements(emptyPlacements(puzzle.zones));
    setZoneStyles({});
    setHistory([]);
    setSelectedChip(null);
    setSelectedNode(null);
    setError(null);
    onResult(null);
  }

  function commit(next: { placements?: Placements; zoneStyles?: ZoneStyles }) {
    setHistory((current) => [...current.slice(-19), { placements, zoneStyles }]);
    if (next.placements) setPlacements(next.placements);
    if (next.zoneStyles) setZoneStyles(next.zoneStyles);
    setError(null);
    onResult(null);
  }

  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory((current) => current.slice(0, -1));
    setPlacements(previous.placements);
    setZoneStyles(previous.zoneStyles);
    setSelectedChip(null);
    setSelectedNode(null);
    setError(null);
    onResult(null);
  }

  function zoneAccepts(zoneId: string, tag: string): boolean {
    const zone = puzzle.zones.find((candidate) => candidate.id === zoneId);
    return Boolean(zone?.accepts.includes(tag));
  }

  function addChip(chipId: string, zoneId: string) {
    const chip = puzzle.palette.find((item) => item.id === chipId);
    const zone = puzzle.zones.find((candidate) => candidate.id === zoneId);
    if (!chip || !zone) return;
    if (!zone.accepts.includes(chip.tag)) {
      setError(`${chip.label} cannot go in the ${zone.label}.`);
      return;
    }
    const current = placements[zoneId] ?? [];
    if (zone.max !== undefined && current.length >= zone.max) {
      setError(`${zone.label} is full.`);
      return;
    }
    const placement: Placement = {
      uid: `node-${(uidRef.current += 1)}`,
      chipId: chip.id,
      tag: chip.tag,
      ...(chip.text !== undefined ? { text: chip.text } : {}),
      ...(chip.src ? { src: chip.src } : {}),
    };
    commit({ placements: { ...placements, [zoneId]: [...current, placement] } });
    setSelectedChip(null);
    setSelectedNode(null);
  }

  function moveItem(fromZoneId: string, uid: string, toZoneId: string) {
    if (fromZoneId === toZoneId) return;
    const item = (placements[fromZoneId] ?? []).find((candidate) => candidate.uid === uid);
    if (!item) return;
    if (!zoneAccepts(toZoneId, item.tag)) {
      setError(`${item.text ?? item.tag} cannot go there.`);
      return;
    }
    const target = placements[toZoneId] ?? [];
    const targetZone = puzzle.zones.find((zone) => zone.id === toZoneId);
    if (targetZone?.max !== undefined && target.length >= targetZone.max) {
      setError(`${targetZone.label} is full.`);
      return;
    }
    commit({
      placements: {
        ...placements,
        [fromZoneId]: (placements[fromZoneId] ?? []).filter((candidate) => candidate.uid !== uid),
        [toZoneId]: [...target, item],
      },
    });
    setSelectedNode(null);
  }

  function removeItem(zoneId: string, uid: string) {
    commit({
      placements: {
        ...placements,
        [zoneId]: (placements[zoneId] ?? []).filter((candidate) => candidate.uid !== uid),
      },
    });
    setSelectedNode(null);
  }

  function moveWithin(zoneId: string, uid: string, direction: -1 | 1) {
    const list = [...(placements[zoneId] ?? [])];
    const index = list.findIndex((candidate) => candidate.uid === uid);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= list.length) return;
    [list[index], list[next]] = [list[next], list[index]];
    commit({ placements: { ...placements, [zoneId]: list } });
  }

  function setStyle(prop: "background" | "size", value: string) {
    if (!styleTarget) return;
    commit({
      zoneStyles: {
        ...zoneStyles,
        [styleTarget]: { ...(zoneStyles[styleTarget] ?? {}), [prop]: value },
      },
    });
  }

  function handleZoneClick(zoneId: string) {
    if (selectedChip) {
      addChip(selectedChip, zoneId);
      return;
    }
    if (selectedNode && selectedNode.zoneId !== zoneId) {
      moveItem(selectedNode.zoneId, selectedNode.uid, zoneId);
    }
  }

  function handleDrop(event: React.DragEvent, zoneId: string) {
    event.preventDefault();
    // Nested zones would otherwise also receive the parent's drop handler.
    event.stopPropagation();
    setDragOverZone(null);
    const data = event.dataTransfer.getData("text/plain");
    if (data.startsWith("chip:")) addChip(data.slice(5), zoneId);
    else if (data.startsWith("node:")) {
      const [, fromZoneId, uid] = data.split(":");
      if (fromZoneId && uid) moveItem(fromZoneId, uid, zoneId);
    }
  }

  // Live preview: the server is the only sanitizer, so the tree goes over HTTP.
  React.useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setPreviewBusy(true);
      api
        .simulatePuzzle(slug, { tree: treeRef.current })
        .then((response) => {
          if (cancelled || response.kind !== "htmllab") return;
          setPreview({ html: response.html, css: response.css, peek: response.peek });
        })
        .catch((err) => {
          if (!cancelled) setError(err instanceof Error ? err.message : "Could not draw the page.");
        })
        .finally(() => {
          if (!cancelled) setPreviewBusy(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [slug, treeSignature]);

  React.useEffect(() => {
    if (checkSignal === 0) return;
    let cancelled = false;
    setChecking(true);
    setError(null);
    api
      .checkChallenge(slug, EMPTY_FILES, { tree: treeRef.current })
      .then((response) => {
        if (!cancelled) onResult(response);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not check this page.");
          onResult(null);
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
    // The check only runs when the parent bumps the signal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkSignal]);

  const selectedChipDef = selectedChip ? puzzle.palette.find((chip) => chip.id === selectedChip) : null;
  const selectedItemDef = selectedNode
    ? (placements[selectedNode.zoneId] ?? []).find((item) => item.uid === selectedNode.uid)
    : null;

  const selectionHint = selectedChipDef
    ? `Tap a page box to add the ${selectedChipDef.label.toLowerCase()}.`
    : selectedItemDef
      ? "Tap another page box to move it, or use the arrows to reorder."
      : "Drag a chip into a page box, or tap a chip first and then tap a box.";

  function renderItem(zone: HtmlLabZone, item: Placement, index: number, total: number) {
    const chip = puzzle.palette.find((candidate) => candidate.id === item.chipId);
    const selected = selectedNode?.zoneId === zone.id && selectedNode.uid === item.uid;
    return (
      <div
        key={item.uid}
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData("text/plain", `node:${zone.id}:${item.uid}`);
          event.dataTransfer.effectAllowed = "move";
        }}
        className={cn(
          "flex min-h-12 items-center gap-1 rounded-xl border-2 bg-card pr-1",
          selected ? "border-accent-coral" : "border-border",
        )}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setSelectedNode((current) =>
              current?.uid === item.uid ? null : { zoneId: zone.id, uid: item.uid },
            );
            setSelectedChip(null);
          }}
          aria-pressed={selected}
          className="focus-ring flex min-h-12 flex-1 items-center gap-2 rounded-l-xl px-2 text-left"
        >
          <GripVertical className="size-5 shrink-0 text-muted-foreground/60" aria-hidden />
          <span aria-hidden className="text-xl leading-none">
            {chip?.emoji ?? "📦"}
          </span>
          <span className="min-w-0 text-[15px] font-bold">{item.text ?? chip?.label ?? item.tag}</span>
        </button>
        <span className="flex shrink-0 gap-0.5">
          <button
            type="button"
            aria-label={`Move ${item.text ?? item.tag} up`}
            onClick={(event) => {
              event.stopPropagation();
              moveWithin(zone.id, item.uid, -1);
            }}
            disabled={index === 0}
            className="focus-ring grid size-12 place-items-center rounded-lg hover:bg-secondary disabled:opacity-30"
          >
            <ArrowUp className="size-5" />
          </button>
          <button
            type="button"
            aria-label={`Move ${item.text ?? item.tag} down`}
            onClick={(event) => {
              event.stopPropagation();
              moveWithin(zone.id, item.uid, 1);
            }}
            disabled={index === total - 1}
            className="focus-ring grid size-12 place-items-center rounded-lg hover:bg-secondary disabled:opacity-30"
          >
            <ArrowDown className="size-5" />
          </button>
          <button
            type="button"
            aria-label={`Remove ${item.text ?? item.tag}`}
            onClick={(event) => {
              event.stopPropagation();
              removeItem(zone.id, item.uid);
            }}
            className="focus-ring grid size-12 place-items-center rounded-lg text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-5" />
          </button>
        </span>
      </div>
    );
  }

  function renderZone(zone: HtmlLabZone): React.ReactNode {
    const items = placements[zone.id] ?? [];
    const childZones = puzzle.zones.filter((candidate) => candidate.parentZoneId === zone.id);
    const dropActive = dragOverZone === zone.id;
    const canPlace = selectedChipDef
      ? zone.accepts.includes(selectedChipDef.tag)
      : selectedItemDef
        ? zone.accepts.includes(selectedItemDef.tag) && selectedNode?.zoneId !== zone.id
        : false;
    const actionLabel = selectedChipDef ? "Add here" : selectedItemDef ? "Move here" : null;

    return (
      <section
        key={zone.id}
        role="group"
        aria-label={zone.label}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOverZone(zone.id);
        }}
        onDragLeave={() => setDragOverZone((current) => (current === zone.id ? null : current))}
        onDrop={(event) => handleDrop(event, zone.id)}
        onClick={(event) => {
          if (event.target === event.currentTarget) handleZoneClick(zone.id);
        }}
        className={cn(
          "rounded-2xl border-2 p-3 transition-colors",
          dropActive ? "border-accent-coral bg-accent-coral-soft/40" : "border-border bg-muted/30",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="text-[15px] font-extrabold">{zone.label}</h3>
            {!isExplorer ? (
              <code className="rounded bg-card px-1.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                {zone.tag}
              </code>
            ) : null}
          </div>
          {actionLabel && canPlace ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handleZoneClick(zone.id);
              }}
              className="focus-ring inline-flex min-h-12 items-center gap-1 rounded-xl border-2 border-border bg-card px-3 text-[13px] font-extrabold hover:border-accent-coral/50"
            >
              <Plus className="size-4" />
              {actionLabel}
            </button>
          ) : null}
        </div>

        <div
          className="mt-2 flex flex-wrap items-start gap-2"
          onClick={(event) => {
            if (event.target === event.currentTarget) handleZoneClick(zone.id);
          }}
        >
          {items.length === 0 && childZones.length === 0 ? (
            <span className="px-1 py-2 text-[13px] font-semibold text-muted-foreground">
              {selectedChipDef && canPlace ? "Tap here to add it" : "empty"}
            </span>
          ) : (
            items.map((item, index) => renderItem(zone, item, index, items.length))
          )}
          {childZones.length > 0 ? (
            <div className="w-full space-y-2">{childZones.map((child) => renderZone(child))}</div>
          ) : null}
        </div>
      </section>
    );
  }

  const target = puzzle.styles?.target;

  return (
    <div className="flex min-h-0 flex-col gap-3 lg:h-full">
      <div className="rounded-2xl border-2 border-border bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[15px] text-muted-foreground">{puzzle.intro}</p>
            <p className="mt-1 text-[17px] font-extrabold text-primary">🎯 {goalText(puzzle)}</p>
          </div>
          <ReadAloud compact text={`${puzzle.intro} ${goalText(puzzle)}`} label="Read the goal" />
        </div>
        <p className="mt-2 text-[13px] font-semibold text-muted-foreground">{selectionHint}</p>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <div className="scrollbar-thin min-h-0 space-y-3 overflow-y-auto pr-1 max-lg:overflow-visible">
          <section aria-label="Element chips">
            <h2 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Things to add <span className="font-normal normal-case">(tap one first)</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {puzzle.palette.map((chip) => {
                const selected = selectedChip === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", `chip:${chip.id}`);
                      event.dataTransfer.effectAllowed = "copy";
                      setSelectedChip(chip.id);
                      setSelectedNode(null);
                    }}
                    onClick={() => {
                      setSelectedChip((current) => (current === chip.id ? null : chip.id));
                      setSelectedNode(null);
                    }}
                    aria-pressed={selected}
                    className={cn(
                      "focus-ring flex min-h-14 items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left text-[15px] font-extrabold",
                      selected
                        ? "border-accent-coral bg-accent-coral-soft"
                        : "border-border bg-card hover:border-accent-coral/40 hover:bg-secondary",
                    )}
                  >
                    <span aria-hidden className="text-2xl leading-none">
                      {chip.emoji}
                    </span>
                    <span className="min-w-0 flex-1">{chip.label}</span>
                    {!isExplorer ? (
                      <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {chip.tag}
                      </code>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-label="Page boxes">
            <h2 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Page boxes <span className="font-normal normal-case">(drop or tap)</span>
            </h2>
            <div className="space-y-2">
              {rootZone ? (
                <>
                  {(placements[rootZone.id] ?? []).length > 0 ? (
                    <section className="rounded-2xl border-2 border-border bg-muted/30 p-3">
                      <h3 className="text-[15px] font-extrabold">{rootZone.label}</h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(placements[rootZone.id] ?? []).map((item, index) =>
                          renderItem(rootZone, item, index, (placements[rootZone.id] ?? []).length),
                        )}
                      </div>
                    </section>
                  ) : null}
                  {puzzle.zones
                    .filter((zone) => zone.parentZoneId === rootZone.id)
                    .map((zone) => renderZone(zone))}
                </>
              ) : null}
            </div>
          </section>

          {puzzle.styles?.enabled ? (
            <section
              aria-label="Style lab"
              className="rounded-2xl border-2 border-border bg-card p-3"
            >
              <h2 className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
                Style lab
              </h2>
              <p className="mt-1 text-[13px] font-semibold text-muted-foreground">
                Pick a box, then a colour and a text size. No typing.
              </p>

              <div className="mt-2 flex flex-wrap gap-2">
                {puzzle.styles.zoneIds
                  .map((zoneId) => puzzle.zones.find((zone) => zone.id === zoneId))
                  .filter((zone): zone is HtmlLabZone => zone !== undefined && zone.tag !== "body")
                  .map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setStyleTarget(zone.id)}
                      aria-pressed={styleTarget === zone.id}
                      className={cn(
                        "focus-ring min-h-12 rounded-xl border-2 px-3 text-[14px] font-extrabold",
                        styleTarget === zone.id
                          ? "border-accent-coral bg-accent-coral-soft"
                          : "border-border bg-secondary",
                      )}
                    >
                      {zone.label}
                    </button>
                  ))}
              </div>

              {puzzle.styles.props.includes("background") ? (
                <div className="mt-3">
                  <p className="text-[13px] font-extrabold">Background</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {SWATCHES.map((swatch) => {
                      const active = zoneStyles[styleTarget]?.background === swatch.id;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() => setStyle("background", swatch.id)}
                          aria-pressed={active}
                          aria-label={`${swatch.label} background`}
                          className={cn(
                            "focus-ring flex min-h-12 items-center gap-2 rounded-xl border-2 px-2 text-[13px] font-bold",
                            active ? "border-foreground" : "border-border",
                          )}
                        >
                          <span
                            aria-hidden
                            className="size-6 rounded-full border border-black/10"
                            style={{ background: swatch.css }}
                          />
                          {swatch.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {puzzle.styles.props.includes("size") ? (
                <div className="mt-3">
                  <p className="text-[13px] font-extrabold">Text size</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {SIZES.map((size) => {
                      const active = zoneStyles[styleTarget]?.size === size.id;
                      return (
                        <button
                          key={size.id}
                          type="button"
                          onClick={() => setStyle("size", size.id)}
                          aria-pressed={active}
                          className={cn(
                            "focus-ring min-h-12 rounded-xl border-2 px-4 text-[14px] font-extrabold",
                            active ? "border-accent-coral bg-accent-coral-soft" : "border-border bg-secondary",
                          )}
                        >
                          {size.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        <div className="flex min-h-[280px] flex-col gap-2 lg:min-h-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Live page
            </h2>
            <div className="flex items-center gap-2">
              {previewBusy ? (
                <span className="flex items-center gap-1 text-[12px] font-semibold text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> drawing…
                </span>
              ) : null}
              {!isExplorer ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPeek((current) => !current)}
                  aria-pressed={showPeek}
                >
                  {showPeek ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  Peek at the tags
                </Button>
              ) : null}
            </div>
          </div>
          <div className="min-h-[240px] flex-1 overflow-hidden rounded-xl border-2 border-border bg-white">
            <SandboxPreview
              files={{ html: preview.html, css: preview.css, js: "" }}
              title="Your page preview"
            />
          </div>
          {showPeek && !isExplorer ? (
            <div className="rounded-xl border-2 border-border bg-card p-3">
              <p className="text-[12px] font-extrabold uppercase tracking-widest text-muted-foreground">
                Real HTML (read only)
              </p>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted p-2 text-[12px] leading-5">
                {preview.peek || "Building…"}
              </pre>
            </div>
          ) : null}

          {target ? (
            <div className="flex items-center gap-3 rounded-xl border-2 border-dashed border-border bg-card p-3">
              <span
                aria-hidden
                className="grid size-12 shrink-0 place-items-center rounded-lg border border-black/10 text-[15px] font-extrabold text-[#1B1206]"
                style={{
                  background: SWATCHES.find((swatch) => swatch.id === target.background)?.css ?? "#f1f5f9",
                  fontSize: target.size === "large" ? "20px" : target.size === "small" ? "11px" : "15px",
                }}
              >
                Aa
              </span>
              <p className="text-[13px] font-semibold text-muted-foreground">
                Match the look:{" "}
                <strong className="text-foreground">
                  {SWATCHES.find((swatch) => swatch.id === target.background)?.label ?? "any colour"}
                </strong>{" "}
                background,{" "}
                <strong className="text-foreground">
                  {SIZES.find((size) => size.id === target.size)?.label ?? "any size"}
                </strong>{" "}
                text.
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={undo} disabled={history.length === 0 || checking}>
            <Undo2 className="size-4" />
            Undo
          </Button>
          <Button type="button" variant="outline" onClick={resetAll} disabled={checking}>
            <RotateCcw className="size-4" />
            Start again
          </Button>
          <span className="text-[13px] font-semibold text-muted-foreground">
            {placedCount === 0
              ? "No boxes placed yet."
              : `${placedCount} ${placedCount === 1 ? "thing" : "things"} placed.`}
          </span>
          {checking ? (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Checking…
            </span>
          ) : null}
          {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}

