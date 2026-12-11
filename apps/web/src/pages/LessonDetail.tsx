import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Loader2,
  PlayCircle,
  Wand2,
} from "lucide-react";
import { api, type ChallengeSummary, type Lesson } from "@/lib/api";
import { challengeKindLabel } from "@/lib/challengeMeta";
import { getTemplate, type StarterTemplate } from "@/lib/templates";
import { LESSON_FLOW, MAKE_FROM_STARTER, isPendingTemplate } from "@/lib/flow";
import { useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { Diagram } from "@/components/Diagram";
import { ReadAloud } from "@/components/ReadAloud";
import { Breadcrumb } from "@/components/AppShell";
import { ErrorState, LoadingState } from "@/components/States";
import { tierBadgeTone, tierName } from "@/pages/Learn";
import { stripLeadingHeading } from "@/lib/utils";

function youtubeId(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    if (url.hostname === "youtu.be" || url.hostname.endsWith("youtu.be")) {
      return url.pathname.replace("/", "") || null;
    }
    if (url.hostname.includes("youtube.com") || url.hostname.includes("youtube-nocookie.com")) {
      const v = url.searchParams.get("v");
      if (v) return v;
      const parts = url.pathname.split("/");
      const embedIndex = parts.indexOf("embed");
      if (embedIndex >= 0 && parts[embedIndex + 1]) return parts[embedIndex + 1];
    }
  } catch {
    return null;
  }
  return null;
}

function VideoSection({ lesson }: { lesson: Lesson }) {
  const [failedPath, setFailedPath] = React.useState(false);

  if (lesson.videoPath && !failedPath) {
    return (
      <div className="overflow-hidden rounded-2xl border border-border bg-black">
        <video
          key={lesson.videoPath}
          controls
          preload="metadata"
          className="aspect-video w-full"
          onError={() => setFailedPath(true)}
        >
          <source src={lesson.videoPath} />
          Your browser cannot play this video.
        </video>
      </div>
    );
  }

  if (lesson.videoUrl) {
    const id = youtubeId(lesson.videoUrl);
    if (id) {
      return (
        <div className="overflow-hidden rounded-2xl border border-border bg-black">
          <iframe
            title={`Video for ${lesson.title}`}
            src={`https://www.youtube-nocookie.com/embed/${id}`}
            className="aspect-video w-full"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      );
    }
    return (
      <div className="overflow-hidden rounded-2xl border border-border bg-black">
        <iframe
          title={`Video for ${lesson.title}`}
          src={lesson.videoUrl}
          className="aspect-video w-full"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }

  return null;
}

/** The one Make a lesson offers, after resolving the contract against the gallery. */
type MakeTarget =
  | { state: "starter" }
  | { state: "template"; template: StarterTemplate }
  | { state: "pending"; templateId: string }
  | { state: "none" };

interface LessonMake {
  primary: MakeTarget;
  /** Live "another way" templates, in declared order. */
  alternatives: StarterTemplate[];
}

/**
 * Resolve Learn → Make from the lesson payload (seeded from
 * apps/api/src/data/flow.ts), falling back to the web contract for an older
 * server. A pending sandbox never becomes a dead button: the lesson shows its
 * declared secondary instead, or a quiet note when it has none.
 */
function resolveLessonMake(lesson: Lesson): LessonMake {
  const isCode = (lesson.kind ?? "code") !== "unplugged";
  const flow = LESSON_FLOW[lesson.slug];
  const declared =
    lesson.makeTemplateId !== undefined ? lesson.makeTemplateId : flow?.makeTemplateId ?? null;
  // The API always returns an array, so an empty one is a real value: a parent who
  // clears the column must not get the seeded "Another way" buttons back. Only an
  // absent field (an older server) falls back to the web copy.
  const alternativeIds = lesson.alternativeTemplateIds ?? flow?.alternativeTemplateIds ?? [];
  // "Another way" only offers projects that can actually be opened: an
  // alternative that names a Phase-4 sandbox (or any unknown id) is filtered out
  // rather than rendered as a button that does nothing. check:flow validates the
  // ids themselves, so a missing entry is a gate failure, not a silent drop.
  const liveAlternatives = alternativeIds
    .map((id) => getTemplate(id))
    .filter((template): template is StarterTemplate => Boolean(template));

  // A code lesson always has a Make — its own starter files — even when no
  // template was declared: `POST /api/lessons` defaults `kind:'code'` and
  // `makeTemplateId:null`, and the starter is the project that lesson is built
  // around. Only an unplugged lesson can be genuinely Make-less.
  const starterFallback: MakeTarget = isCode
    ? { state: "starter" }
    : { state: "none" };

  if (declared === MAKE_FROM_STARTER) {
    return { primary: { state: "starter" }, alternatives: liveAlternatives };
  }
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
    if (first) {
      // The declared sandbox has not shipped yet: the live alternative stands in,
      // so the lesson still has exactly one Make button and no dead end.
      return { primary: { state: "template", template: first }, alternatives: rest };
    }
    return { primary: { state: "pending", templateId: declared }, alternatives: [] };
  }
  // An id that is neither live nor a declared sandbox cannot be opened, so fall
  // back to the starter rather than stranding a code lesson without a Make.
  return { primary: starterFallback, alternatives: liveAlternatives };
}

function StepCard({
  step,
  title,
  done,
  children,
}: {
  step: number;
  title: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-3xl border-[3px] border-border bg-card p-4 shadow-[0_6px_0_hsl(var(--secondary))]">
      <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
        Step {step} · {title}
      </p>
      <div className="mt-2 flex min-w-0 flex-1 flex-col">{children}</div>
      {done ? (
        <span className="sr-only">This step is done.</span>
      ) : null}
    </div>
  );
}

export function LessonDetailPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const { toast } = useToast();
  const [lesson, setLesson] = React.useState<Lesson | null>(null);
  const [challenges, setChallenges] = React.useState<ChallengeSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [creatingStudio, setCreatingStudio] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // The mission titles/kinds come from the Play list; if it fails, the
      // lesson still renders and the primary link falls back to the raw slug.
      const [data, allChallenges] = await Promise.all([
        api.getLesson(slug),
        api.listChallenges().catch(() => [] as ChallengeSummary[]),
      ]);
      setLesson(data);
      setChallenges(allChallenges);
      void api.markProgress("lesson", data.slug).catch(() => undefined);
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

  /** Make from the lesson's own starter files (the code-lesson Make). */
  async function tryThisNow() {
    if (!lesson || needsProfile()) return;
    if (!profile) return;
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

  /** Make from a gallery template (the unplugged Make, or "another way"). */
  async function openInStudio(template: StarterTemplate) {
    if (!lesson || needsProfile()) return;
    if (!profile) return;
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

  if (loading) return <LoadingState label="Loading lesson…" />;
  if (error)
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  if (!lesson) return null;

  const hasVideo = Boolean(lesson.videoPath || lesson.videoUrl);
  const isUnplugged = lesson.kind === "unplugged";
  const readText = `${lesson.title}. ${lesson.summary}`;

  // Lesson → mission continuity. The primary slug is always linkable even if
  // the Play list has not loaded; titles/kinds appear once it has.
  const missionSlugs = lesson.challengeSlugs ?? [];
  const missionBySlug = new Map(challenges.map((challenge) => [challenge.slug, challenge]));
  const primarySlug = missionSlugs[0];
  const primaryMission = primarySlug ? missionBySlug.get(primarySlug) : undefined;
  const otherMissions = missionSlugs.slice(1).map((missionSlug) => ({
    slug: missionSlug,
    challenge: missionBySlug.get(missionSlug),
  }));

  const make = resolveLessonMake(lesson);
  const starterTitle = lesson.starter?.title || lesson.title;
  const primaryTemplate = make.primary.state === "template" ? make.primary.template : null;

  const makeButton =
    make.primary.state === "starter" ? (
      <Button size="lg" className="mt-3 w-full" onClick={() => void tryThisNow()} disabled={creating}>
        {creating ? <Loader2 className="size-5 animate-spin" /> : <FlaskConical className="size-5" />}
        Try This Now
      </Button>
    ) : primaryTemplate ? (
      <Button
        size="lg"
        className="mt-3 w-full"
        onClick={() => void openInStudio(primaryTemplate)}
        disabled={creatingStudio}
      >
        {creatingStudio ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
        Open in Studio
      </Button>
    ) : null;

  return (
    <div className="mx-auto max-w-5xl pb-40 md:pb-0">
      <Breadcrumb items={[{ label: "Learn", to: "/learn" }, { label: lesson.title }]} />

      <header className="flex flex-col gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={tierBadgeTone(lesson.tier)}>{tierName(lesson.tier)}</Badge>
            {hasVideo ? (
              <Badge variant="sky">
                <PlayCircle className="size-4" />
                Video
              </Badge>
            ) : null}
            {isUnplugged ? <Badge variant="mint">🌿 Unplugged</Badge> : null}
          </div>
          <h1 className="mt-3 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
            {lesson.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <p className="max-w-2xl text-[19px] text-muted-foreground">{lesson.summary}</p>
            <ReadAloud text={readText} />
          </div>
        </div>
      </header>

      {/* One primary action per step: Learn (this page) → Play → Make. */}
      <section aria-label="Your lesson path" className="mt-6 grid items-start gap-3 md:grid-cols-3">
        <StepCard step={1} title="Learn" done>
          <p className="flex items-center gap-2 text-lg font-extrabold">
            <CheckCircle2 className="size-5 shrink-0 text-success" />
            You're here
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isUnplugged
              ? "Read this together with a grown-up — no screen needed for the lesson itself."
              : "Read the idea, then try it for real."}
          </p>
        </StepCard>

        <StepCard step={2} title="Play">
          {primarySlug ? (
            <>
              <p className="min-w-0 truncate text-lg font-extrabold">
                {primaryMission?.title ?? primarySlug}
              </p>
              {primaryMission ? (
                <Badge variant="outline" className="mt-1 self-start">
                  {challengeKindLabel(primaryMission.kind)}
                </Badge>
              ) : null}
              <Button asChild size="lg" className="mt-3 w-full">
                <Link to={`/challenges/${primarySlug}`}>
                  <PlayCircle className="size-5" />
                  Go to Play
                </Link>
              </Button>
              {otherMissions.length > 0 ? (
                <div className="mt-3 space-y-1.5">
                  <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
                    More missions
                  </p>
                  {otherMissions.map(({ slug: missionSlug, challenge }) => (
                    <Link
                      key={missionSlug}
                      to={`/challenges/${missionSlug}`}
                      className="focus-ring flex min-h-11 items-center justify-between gap-2 rounded-xl border-2 border-border bg-background px-3 text-[15px] font-bold transition-colors hover:border-accent-coral/40"
                    >
                      <span className="min-w-0 truncate">{challenge?.title ?? missionSlug}</span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  ))}
                  <Link
                    to={`/challenges?lesson=${encodeURIComponent(lesson.slug)}`}
                    className="focus-ring inline-flex min-h-11 items-center text-sm font-bold text-primary hover:underline"
                  >
                    See all {missionSlugs.length} missions
                  </Link>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <p className="text-lg font-extrabold">No mission yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                This lesson is reading only for now.
              </p>
            </>
          )}
        </StepCard>

        <StepCard step={3} title="Make">
          {make.primary.state === "starter" ? (
            <>
              <p className="min-w-0 truncate text-lg font-extrabold">{starterTitle}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                A real project with HTML, CSS and JavaScript — ready for you to change.
              </p>
            </>
          ) : null}
          {make.primary.state === "template" ? (
            <>
              <p className="min-w-0 truncate text-lg font-extrabold">
                <span aria-hidden className="mr-1">
                  {make.primary.template.emoji}
                </span>
                {make.primary.template.title}
              </p>
              <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                {make.primary.template.description}
              </p>
            </>
          ) : null}
          {make.primary.state === "pending" ? (
            <>
              <p className="text-lg font-extrabold">A new Make is on its way</p>
              <p className="mt-1 text-sm text-muted-foreground">
                This lesson gets its own Make project with the next update. Try the mission in
                Play for now.
              </p>
            </>
          ) : null}
          {make.primary.state === "none" ? (
            <>
              <p className="text-lg font-extrabold">Nothing to make yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                This one is about thinking and talking, not typing.
              </p>
            </>
          ) : null}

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
                    <span aria-hidden className="mr-1">
                      {alternative.emoji}
                    </span>
                    {alternative.title}
                  </button>
                </React.Fragment>
              ))}
            </div>
          ) : null}

          <Link
            to={`/studio?lesson=${encodeURIComponent(lesson.slug)}`}
            className="focus-ring mt-2 inline-flex min-h-11 items-center text-sm font-bold text-muted-foreground hover:text-foreground hover:underline"
          >
            More Make starters →
          </Link>
        </StepCard>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <article className="min-w-0">
          <Markdown>{stripLeadingHeading(lesson.contentMd)}</Markdown>
        </article>

        {hasVideo || lesson.diagram ? (
          <aside className="space-y-5">
            {hasVideo ? (
              <section aria-label="Lesson video">
                <h2 className="mb-2 text-sm font-extrabold uppercase tracking-widest text-muted-foreground">
                  Watch
                </h2>
                <VideoSection lesson={lesson} />
              </section>
            ) : null}

            {lesson.diagram ? (
              <section aria-label="Lesson diagram">
                <h2 className="mb-2 text-sm font-extrabold uppercase tracking-widest text-muted-foreground">
                  How it works
                </h2>
                <Diagram diagram={lesson.diagram} />
              </section>
            ) : null}
          </aside>
        ) : null}
      </div>

      {/* Sticky Explorer-friendly actions on small screens: one per step. */}
      {primarySlug || makeButton ? (
        <div className="fixed inset-x-0 bottom-[62px] z-30 flex gap-2 border-t border-border bg-card/95 p-3 backdrop-blur md:hidden">
          {primarySlug ? (
            <Button asChild variant="outline" size="lg" className="flex-1">
              <Link to={`/challenges/${primarySlug}`}>
                <PlayCircle className="size-5" />
                Play
              </Link>
            </Button>
          ) : null}
          {make.primary.state === "starter" ? (
            <Button className="flex-1" size="lg" onClick={() => void tryThisNow()} disabled={creating}>
              {creating ? <Loader2 className="size-5 animate-spin" /> : <FlaskConical className="size-5" />}
              Make it
            </Button>
          ) : primaryTemplate ? (
            <Button
              className="flex-1"
              size="lg"
              onClick={() => void openInStudio(primaryTemplate)}
              disabled={creatingStudio}
            >
              {creatingStudio ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
              Make it
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
