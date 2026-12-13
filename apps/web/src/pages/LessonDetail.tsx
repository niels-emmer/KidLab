import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Loader2,
  Lock,
  PlayCircle,
  Sparkles,
  Unlock,
  Wand2,
} from "lucide-react";
import { api, type AppConfig, type ChallengeSummary, type Lesson, type Road, type RoadLesson } from "@/lib/api";
import { getTemplate, type StarterTemplate } from "@/lib/templates";
import { LESSON_FLOW, MAKE_FROM_STARTER, isPendingTemplate } from "@/lib/flow";
import {
  LESSON_COMPLETE_HEADING,
  LESSON_COMPLETE_LINE,
  LESSON_CONCEPT_TITLE,
  LESSON_GATE_HEADING,
  LESSON_GATE_RESUME,
  LESSON_GATE_RESUME_LINE,
  LESSON_GATE_START,
  exercisesVisible,
  lessonGateAction,
} from "@/lib/lessonGate";
import { useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { ReadAloud } from "@/components/ReadAloud";
import { Breadcrumb } from "@/components/AppShell";
import { RoadArt } from "@/components/RoadArt";
import { GateExercise } from "@/components/GateExercise";
import { LessonAsk } from "@/components/LessonAsk";
import { Progress } from "@/components/Progress";
import { ErrorState, LoadingState } from "@/components/States";
import { tierBadgeTone, tierName } from "@/pages/Learn";
import { stripLeadingHeading } from "@/lib/utils";

/** The one Make a lesson offers, after resolving the contract against the gallery. */
type MakeTarget =
  | { state: "starter" }
  | { state: "template"; template: StarterTemplate }
  | { state: "pending"; templateId: string }
  | { state: "none" };

interface LessonMake {
  primary: MakeTarget;
  alternatives: StarterTemplate[];
}

function resolveLessonMake(lesson: Lesson): LessonMake {
  const isCode = (lesson.kind ?? "code") !== "unplugged";
  const flow = LESSON_FLOW[lesson.slug];
  const declared =
    lesson.makeTemplateId !== undefined ? lesson.makeTemplateId : flow?.makeTemplateId ?? null;
  const alternativeIds = lesson.alternativeTemplateIds ?? flow?.alternativeTemplateIds ?? [];
  const liveAlternatives = alternativeIds
    .map((id) => getTemplate(id))
    .filter((template): template is StarterTemplate => Boolean(template));
  const starterFallback: MakeTarget = isCode ? { state: "starter" } : { state: "none" };

  if (declared === MAKE_FROM_STARTER) return { primary: { state: "starter" }, alternatives: liveAlternatives };
  if (!declared) return { primary: starterFallback, alternatives: liveAlternatives };

  const template = getTemplate(declared);
  if (template) {
    return {
      primary: { state: "template", template },
      alternatives: liveAlternatives.filter((option) => option.id !== template.id),
    };
  }
  if (isPendingTemplate(declared)) {
    const [first, ...rest] = liveAlternatives;
    if (first) return { primary: { state: "template", template: first }, alternatives: rest };
    return { primary: { state: "pending", templateId: declared }, alternatives: [] };
  }
  return { primary: starterFallback, alternatives: liveAlternatives };
}

function findRoadLesson(road: Road | null, slug: string): RoadLesson | null {
  for (const chapter of road?.chapters ?? []) {
    const lesson = chapter.lessons.find((item) => item.slug === slug);
    if (lesson) return lesson;
  }
  return null;
}

/**
 * P2a lesson anatomy: pull the first prose paragraph out of the reviewed body as
 * "The big idea" and leave the rest as the read-along. Headings, lists, quotes,
 * code and tables stay in the body; only the opening paragraph moves.
 */
function splitBigIdea(contentMd: string): { idea: string; rest: string } {
  const stripped = stripLeadingHeading(contentMd).trim();
  const blocks = stripped.split(/\n{2,}/);
  const isProse = (block: string): boolean => {
    const text = block.trim();
    if (!text) return false;
    if (/^#{1,6}\s/.test(text)) return false;
    if (/^([-*+]\s|\d+\.\s|>\s|```|\|)/.test(text)) return false;
    return true;
  };
  const index = blocks.findIndex(isProse);
  if (index < 0) return { idea: "", rest: stripped };
  const idea = blocks[index].trim();
  const rest = [...blocks.slice(0, index), ...blocks.slice(index + 1)].join("\n\n").trim();
  return { idea, rest };
}

export function LessonDetailPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const { toast } = useToast();
  const [lesson, setLesson] = React.useState<Lesson | null>(null);
  const [road, setRoad] = React.useState<Road | null>(null);
  const [challenges, setChallenges] = React.useState<ChallengeSummary[]>([]);
  const [config, setConfig] = React.useState<AppConfig | null>(null);
  const [passedGates, setPassedGates] = React.useState<Set<string>>(new Set());
  const [justUnderstood, setJustUnderstood] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [marking, setMarking] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [creatingStudio, setCreatingStudio] = React.useState(false);
  const exercisesRef = React.useRef<HTMLElement | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, nextRoad, allChallenges, progress, appConfig] = await Promise.all([
        api.getLesson(slug),
        api.getRoad().catch(() => null),
        api.listChallenges().catch(() => [] as ChallengeSummary[]),
        api.getProgress().catch(() => ({ challenges: [] as string[], lessons: [] as string[] })),
        api.config().catch(() => null),
      ]);
      setLesson(data);
      setRoad(nextRoad);
      setChallenges(allChallenges);
      setConfig(appConfig);
      setPassedGates(new Set(progress.challenges ?? []));
      // If the server already has evidence (a 1.6 read, or a gate passed on the
      // challenge page), the exercise stage is open on arrival.
      setJustUnderstood(progress.lessons?.includes(slug) ?? false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this lesson.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  React.useEffect(() => {
    void load();
  }, [load]);

  function needsProfile(): boolean {
    if (profile) return false;
    toast({
      title: "Pick a profile first",
      description: "Choose who is learning, then come back to this lesson.",
      variant: "warning",
    });
    navigate("/");
    return true;
  }

  async function tryThisNow() {
    if (!lesson || needsProfile() || !profile) return;
    setCreating(true);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: lesson.starter?.title || lesson.title,
        template: `lesson:${lesson.slug}`,
        files: lesson.starter?.files ?? { html: "", css: "", js: "" },
        sourceKind: "lesson",
        sourceSlug: lesson.slug,
      });
      navigate(`/studio/${project.id}`);
    } catch (err) {
      toast({
        title: "Couldn't start the project",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      setCreating(false);
    }
  }

  async function openInStudio(template: StarterTemplate) {
    if (!lesson || needsProfile() || !profile) return;
    setCreatingStudio(true);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: template.title,
        template: template.id,
        files: template.files,
        sourceKind: "lesson",
        sourceSlug: lesson.slug,
      });
      navigate(`/studio/${project.id}`);
    } catch (err) {
      toast({
        title: "Couldn't open Studio",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      setCreatingStudio(false);
    }
  }

  /** The one explicit gate: pressing this is what records "understood". */
  async function understand() {
    if (!lesson) return;
    setMarking(true);
    try {
      await api.markProgress("lesson", lesson.slug);
      setJustUnderstood(true);
      // Refresh the derived map so mastery/next-lesson state is server truth.
      const [nextRoad, progress] = await Promise.all([
        api.getRoad().catch(() => road),
        api.getProgress().catch(() => null),
      ]);
      if (nextRoad) setRoad(nextRoad);
      if (progress) setPassedGates(new Set(progress.challenges ?? []));
    } catch (err) {
      toast({
        title: "Could not save that",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setMarking(false);
    }
  }

  async function handleGatePassed() {
    const [nextRoad, progress] = await Promise.all([
      api.getRoad().catch(() => road),
      api.getProgress().catch(() => null),
    ]);
    if (nextRoad) setRoad(nextRoad);
    if (progress) setPassedGates(new Set(progress.challenges ?? []));
  }

  /** An understood-but-unmastered lesson still shows the gate: jump to the list. */
  function goToExercises() {
    const target = exercisesRef.current;
    if (!target) return;
    target.scrollIntoView({ block: "start" });
    target.focus({ preventScroll: true });
  }

  if (loading) return <LoadingState label="Loading lesson…" />;
  if (error)
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  if (!lesson) return null;

  const roadLesson = findRoadLesson(road, lesson.slug);
  const chapter = road?.chapters.find((item) => item.slug === lesson.chapterSlug) ?? null;
  const chapterLessons = chapter?.lessons ?? [];
  const position = lesson.chapterPosition ?? roadLesson?.position ?? null;
  const locked = roadLesson?.state === "locked";
  const understood = justUnderstood || (roadLesson?.understood ?? false);
  const gates = lesson.requiredChallengeSlugs?.length
    ? lesson.requiredChallengeSlugs
    : roadLesson?.requiredChallengeSlugs ?? [];
  const gatesDone = gates.filter((gate) => passedGates.has(gate)).length;
  const allGatesPassed = gates.length === 0 || gatesDone === gates.length;
  const mastered = !locked && understood && allGatesPassed;
  const gateAction = lessonGateAction({ locked, understood, mastered });
  const showExercises = exercisesVisible({ locked, understood });

  // Flatten the road once for the next lesson, in road order.
  const flatLessons = road?.chapters.flatMap((item) => item.lessons) ?? [];
  const currentIndex = flatLessons.findIndex((item) => item.slug === lesson.slug);
  const nextLesson = currentIndex >= 0 ? flatLessons[currentIndex + 1] ?? null : null;

  const make = resolveLessonMake(lesson);
  const starterTitle = lesson.starter?.title || lesson.title;
  const primaryTemplate = make.primary.state === "template" ? make.primary.template : null;
  const isUnplugged = lesson.kind === "unplugged";
  const readText = `${lesson.title}. ${lesson.summary}`;
  const missionBySlug = new Map(challenges.map((challenge) => [challenge.slug, challenge]));
  const { idea, rest } = splitBigIdea(lesson.contentMd);

  const makeButton =
    make.primary.state === "starter" ? (
      <Button size="lg" className="mt-3 w-full" onClick={() => void tryThisNow()} disabled={creating}>
        {creating ? <Loader2 className="size-5 animate-spin" /> : <FlaskConical className="size-5" />}
        Try it your way
      </Button>
    ) : primaryTemplate ? (
      <Button size="lg" className="mt-3 w-full" onClick={() => void openInStudio(primaryTemplate)} disabled={creatingStudio}>
        {creatingStudio ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
        Try it your way
      </Button>
    ) : null;

  return (
    <div className="mx-auto max-w-4xl pb-16">
      <Breadcrumb items={[{ label: "Road", to: "/road" }, { label: lesson.title }]} />

      {/* Chapter strip */}
      {chapter && position ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-border bg-card px-4 py-2.5">
          <Badge variant="sky">Chapter {chapter.order} · {chapter.title}</Badge>
          <span className="text-sm font-bold text-muted-foreground">
            Lesson {position} of {chapterLessons.length || chapter.progress.total}
          </span>
          <span className="ml-auto">
            <ReadAloud text={readText} compact />
          </span>
        </div>
      ) : null}

      {locked ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border-[3px] border-border bg-secondary/60 p-4">
          <Lock className="mt-0.5 size-6 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="text-lg font-extrabold">This lesson is still locked</p>
            <p className="text-sm text-muted-foreground">
              Finish{" "}
              {roadLesson?.unlockedBy ? (
                <Link to={`/learn/${roadLesson.unlockedBy.slug}`} className="font-extrabold text-primary hover:underline">
                  {roadLesson.unlockedBy.title}
                </Link>
              ) : (
                "the previous lesson"
              )}{" "}
              to open it. You can still read everything below.
            </p>
          </div>
        </div>
      ) : null}

      {/* Hero illustration — a real P2a asset or the RoadPoster fallback. */}
      <RoadArt
        artKey={lesson.heroArt ?? `lesson/${lesson.slug}`}
        fallbackIcon={isUnplugged ? BookOpen : Sparkles}
        fallbackAccent={chapter?.accent ?? "sky"}
        fallbackLabel={`Illustration for ${lesson.title}`}
        fallbackCaption={position ? `Lesson ${position}` : undefined}
        className="w-full"
      />

      <header className="mt-5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={tierBadgeTone(lesson.tier)}>{tierName(lesson.tier)}</Badge>
          {isUnplugged ? <Badge variant="mint">🌿 Unplugged</Badge> : null}
          {mastered ? (
            <Badge variant="success">
              <CheckCircle2 className="size-4" />
              Mastered
            </Badge>
          ) : null}
        </div>
        <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">{lesson.title}</h1>
        <p className="max-w-2xl text-[19px] text-muted-foreground">{lesson.summary}</p>
      </header>

      {idea ? (
        <section
          aria-label="The big idea"
          className="mt-6 rounded-3xl border-[3px] border-accent-sky/50 bg-accent-sky-soft p-5 sm:p-6"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0B3A55] dark:text-accent-sky">
            The big idea
          </p>
          <div className="mt-2 text-[18px] font-semibold leading-relaxed text-foreground">
            <Markdown>{idea}</Markdown>
          </div>
        </section>
      ) : null}

      {lesson.concept ? (
        <section
          aria-label={`${LESSON_CONCEPT_TITLE}: ${lesson.title}`}
          className="mt-5 rounded-3xl border-[3px] border-accent-mint/50 bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-6"
        >
          <h2 className="text-sm font-extrabold uppercase tracking-widest text-muted-foreground">
            {LESSON_CONCEPT_TITLE}
          </h2>
          <p className="mt-2 text-[17px] leading-relaxed text-foreground sm:text-[18px]">
            {lesson.concept.intro}
          </p>
          {/* A 3-column table is cramped on a phone, so each row becomes a
              labelled card there and the real table starts at `sm`. A 2-column
              table fits at 390 px and keeps its table shape everywhere. */}
          {lesson.concept.headers.length >= 3 ? (
            <ul className="mt-4 space-y-3 sm:hidden">
              {lesson.concept.rows.map((row, rowIndex) => (
                <li key={rowIndex} className="rounded-2xl border-2 border-border bg-background p-3">
                  <dl className="space-y-2">
                    {row.map((cell, cellIndex) => (
                      <div key={cellIndex}>
                        <dt className="text-[13px] font-extrabold uppercase tracking-wide text-muted-foreground">
                          {lesson.concept!.headers[cellIndex]}
                        </dt>
                        <dd className="text-[16px] font-semibold text-foreground">{cell}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          ) : null}
          <div
            className={`mt-4 overflow-x-auto ${
              lesson.concept.headers.length >= 3 ? "hidden sm:block" : ""
            }`}
          >
            <table
              className={`w-full border-collapse text-[16px] sm:text-[17px] ${
                lesson.concept.headers.length >= 3 ? "min-w-[30rem]" : ""
              }`}
            >
              <thead>
                <tr className="bg-secondary">
                  {lesson.concept.headers.map((header) => (
                    <th
                      key={header}
                      scope="col"
                      className="border-2 border-border px-3 py-2 text-left text-[15px] font-extrabold uppercase tracking-wide text-secondary-foreground"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lesson.concept.rows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="even:bg-secondary/40">
                    {row.map((cell, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="border-2 border-border px-3 py-2 align-top font-semibold text-foreground"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {rest ? (
        <section aria-label="Read the lesson" className="mt-6">
          <Markdown>{rest}</Markdown>
        </section>
      ) : null}

      {/* Content → Remember (inside `rest`) → ask → gate → exercises → Make. */}
      {!locked ? (
        <>
          <LessonAsk
            slug={lesson.slug}
            summary={lesson.summary}
            hasConcept={Boolean(lesson.concept)}
            exerciseSlug={gates[0] ?? lesson.challengeSlugs?.[0] ?? null}
            exerciseTitle={missionBySlug.get(gates[0] ?? lesson.challengeSlugs?.[0] ?? "")?.title ?? null}
            llmConfigured={config?.llmConfigured ?? false}
            ask={lesson.ask ?? null}
          />

          {gateAction !== "hidden" ? (
            <section aria-label="Lesson gate" className="mt-6">
              {gateAction === "complete" ? (
                <div className="rounded-3xl border-[3px] border-success/50 bg-success-soft p-5 sm:p-6">
                  <h2 className="inline-flex items-center gap-2 text-2xl font-extrabold text-success">
                    <CheckCircle2 className="size-6" />
                    {LESSON_COMPLETE_HEADING}
                  </h2>
                  <p className="mt-1 text-[16px] font-semibold text-foreground">
                    {LESSON_COMPLETE_LINE}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {nextLesson ? (
                      <Button asChild size="lg" className="h-auto max-w-full whitespace-normal py-3 text-left">
                        <Link to={`/learn/${nextLesson.slug}`}>
                          <span className="min-w-0">Next: {nextLesson.title}</span>
                          <ArrowRight className="size-5 shrink-0" />
                        </Link>
                      </Button>
                    ) : (
                      <Button asChild size="lg">
                        <Link to="/road">
                          See my road
                          <ArrowRight className="size-5" />
                        </Link>
                      </Button>
                    )}
                    <Button asChild variant="outline" size="lg">
                      <Link to="/road">Back to the road</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl border-[3px] border-accent-coral/60 bg-accent-coral-soft p-5 text-center sm:p-6">
                  <h2 className="text-2xl font-extrabold">{LESSON_GATE_HEADING}</h2>
                  <p className="mx-auto mt-1 max-w-md text-[17px] font-semibold text-foreground">
                    {gateAction === "resume" ? LESSON_GATE_RESUME_LINE : LESSON_GATE_START}
                  </p>
                  {gateAction === "resume" ? (
                    <Button
                      size="lg"
                      variant="outline"
                      className="mt-4 w-full sm:w-auto"
                      onClick={goToExercises}
                    >
                      {LESSON_GATE_RESUME}
                      <ArrowRight className="size-5" />
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      className="mt-4 w-full sm:w-auto"
                      onClick={() => void understand()}
                      disabled={marking}
                    >
                      {marking ? <Loader2 className="size-5 animate-spin" /> : <Unlock className="size-5" />}
                      {LESSON_GATE_START}
                    </Button>
                  )}
                </div>
              )}
            </section>
          ) : null}

          {showExercises ? (
            <section
              ref={exercisesRef}
              tabIndex={-1}
              aria-label="Lesson exercises"
              className="mt-6 scroll-mt-24 outline-none"
            >
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-xl font-extrabold">
                    <Sparkles className="size-5 text-[hsl(var(--accent-coral))]" />
                    Exercises
                  </h2>
                  <p className="text-sm font-bold text-muted-foreground">
                    {gatesDone} of {gates.length} done · {gates.length - gatesDone} to go
                  </p>
                </div>
                <Progress
                  value={gates.length > 0 ? Math.round((gatesDone / gates.length) * 100) : 100}
                  aria-label="Exercise progress"
                />

                <div className="mt-4 space-y-4">
                  {gates.map((gate, index) => (
                    <GateExercise
                      key={gate}
                      slug={gate}
                      index={index + 1}
                      total={gates.length}
                      passed={passedGates.has(gate)}
                      onPassed={() => void handleGatePassed()}
                    />
                  ))}
                </div>

                {!mastered ? (
                  <p className="mt-3 text-sm font-semibold text-muted-foreground">
                    Pass every exercise above. A miss is normal — that is the loop doing its job.
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      {/* The Make is the reward after the gate, never a competing primary action. */}
      {mastered ? (
        <section aria-label="Make it your own" className="mt-8 rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))]">
          <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">Try it your way</p>
          {make.primary.state === "starter" ? (
            <p className="mt-1 text-[17px] font-bold">{starterTitle}</p>
          ) : primaryTemplate ? (
            <p className="mt-1 text-[17px] font-bold">
              <span aria-hidden className="mr-1">{primaryTemplate.emoji}</span>
              {primaryTemplate.title}
            </p>
          ) : (
            <p className="mt-1 text-[17px] font-bold">Nothing to build for this one — it is about thinking.</p>
          )}
          {makeButton}
          {make.alternatives.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-baseline gap-x-1 gap-y-1 text-sm">
              <span className="font-bold text-muted-foreground">Another way:</span>
              {make.alternatives.map((alternative, index) => (
                <React.Fragment key={alternative.id}>
                  {index > 0 ? <span className="text-muted-foreground">·</span> : null}
                  <button
                    type="button"
                    onClick={() => void openInStudio(alternative)}
                    disabled={creatingStudio}
                    className="focus-ring inline-flex min-h-11 items-center font-bold text-primary underline-offset-2 hover:underline disabled:opacity-60"
                  >
                    <span aria-hidden className="mr-1">{alternative.emoji}</span>
                    {alternative.title}
                  </button>
                </React.Fragment>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Footer escapes */}
      <div className="mt-8 flex flex-wrap items-center gap-3 text-sm font-bold">
        <Link to="/road" className="focus-ring inline-flex min-h-11 items-center gap-1 text-primary hover:underline">
          <ChevronRight className="size-4 rotate-180" />
          Back to the road
        </Link>
        {lesson.challengeSlugs?.[0] ? (
          <Link
            to={`/challenges/${lesson.challengeSlugs[0]}`}
            className="focus-ring inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground hover:underline"
          >
            <PlayCircle className="size-4" />
            {missionBySlug.get(lesson.challengeSlugs[0])?.title ?? "Open the mission"}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
