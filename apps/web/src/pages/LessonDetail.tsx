import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FlaskConical, Loader2, PlayCircle, Sparkles, Wand2 } from "lucide-react";
import { api, type ChallengeSummary, type Lesson } from "@/lib/api";
import { challengeKindLabel } from "@/lib/challengeMeta";
import { getTemplate, LESSON_TEMPLATE_LINKS } from "@/lib/templates";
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

  async function tryThisNow() {
    if (!lesson) return;
    if (!profile) {
      toast({
        title: "Pick a profile first",
        description: "Choose who is learning, then come back to this lesson.",
        variant: "warning",
      });
      navigate("/");
      return;
    }
    setCreating(true);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: lesson.starter?.title || lesson.title,
        template: `lesson:${lesson.slug}`,
        files: lesson.starter?.files ?? { html: "", css: "", js: "" },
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

  async function openInStudio(templateId: string) {
    if (!profile) {
      toast({
        title: "Pick a profile first",
        description: "Choose who is learning, then come back to this lesson.",
        variant: "warning",
      });
      navigate("/");
      return;
    }
    const template = getTemplate(templateId);
    if (!template) return;
    setCreatingStudio(true);
    try {
      const project = await api.createProject({
        profileId: profile.id,
        title: template.title,
        template: template.id,
        files: template.files,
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

  const linkedTemplateId = LESSON_TEMPLATE_LINKS[lesson.slug];
  const linkedTemplate = linkedTemplateId ? getTemplate(linkedTemplateId) : undefined;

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

  return (
    <div className="mx-auto max-w-5xl pb-40 md:pb-0">
      <Breadcrumb items={[{ label: "Learn", to: "/learn" }, { label: lesson.title }]} />

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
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
        <div className="hidden shrink-0 gap-2 sm:flex">
          {isUnplugged ? null : (
            <Button size="lg" onClick={() => void tryThisNow()} disabled={creating}>
              {creating ? <Loader2 className="size-5 animate-spin" /> : <FlaskConical className="size-5" />}
              Try This Now
            </Button>
          )}
          {linkedTemplate ? (
            <Button
              size="lg"
              variant="outline"
              onClick={() => void openInStudio(linkedTemplate.id)}
              disabled={creatingStudio}
            >
              {creatingStudio ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
              Open in Studio
            </Button>
          ) : null}
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <article className="min-w-0">
          <Markdown>{stripLeadingHeading(lesson.contentMd)}</Markdown>
        </article>

        <aside className="space-y-5">
          <section className="rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))]">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Sparkles className="size-5 text-[hsl(var(--accent-grape))]" />
              {isUnplugged ? "Do this one together" : "What you'll build"}
            </h2>
            {isUnplugged ? (
              <>
                <p className="mt-2 text-[17px] font-bold">No screen needed for this one.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Grab a grown-up and work through the cards together, then try the matching
                  challenge.
                </p>
                {primarySlug ? (
                  <div className="mt-4">
                    {primaryMission ? (
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-bold">{primaryMission.title}</span>
                        <Badge variant="outline">{challengeKindLabel(primaryMission.kind)}</Badge>
                      </div>
                    ) : null}
                    <Button asChild size="lg" className="w-full">
                      <Link to={`/challenges/${primarySlug}`}>
                        <PlayCircle className="size-5" />
                        Go to Play
                      </Link>
                    </Button>
                    {otherMissions.length > 0 ? (
                      <div className="mt-4 space-y-2">
                        <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
                          More missions for this lesson
                        </p>
                        {otherMissions.map(({ slug: missionSlug, challenge }) => (
                          <Link
                            key={missionSlug}
                            to={`/challenges/${missionSlug}`}
                            className="focus-ring flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 border-border bg-background px-3 text-[15px] font-bold transition-colors hover:border-accent-coral/40"
                          >
                            <span className="min-w-0 truncate">
                              {challenge?.title ?? missionSlug}
                            </span>
                            {challenge ? (
                              <Badge variant="outline" className="shrink-0">
                                {challengeKindLabel(challenge.kind)}
                              </Badge>
                            ) : null}
                          </Link>
                        ))}
                        <Link
                          to={`/challenges?lesson=${encodeURIComponent(lesson.slug)}`}
                          className="focus-ring inline-flex min-h-12 items-center text-sm font-bold text-primary hover:underline"
                        >
                          See all {missionSlugs.length} missions
                        </Link>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <Button asChild variant="outline" className="mt-4 w-full">
                    <Link to="/challenges">Go to Play</Link>
                  </Button>
                )}
              </>
            ) : (
              <>
                <p className="mt-2 text-[17px] font-bold">{lesson.starter?.title || lesson.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  A real project with HTML, CSS and JavaScript — ready for you to change.
                </p>
                <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                  Use <strong className="text-foreground">Try This Now</strong> at the top to make it yours.
                </p>
              </>
            )}
          </section>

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
      </div>

      {/* Sticky Explorer-friendly action on small screens */}
      {isUnplugged && !linkedTemplate ? null : (
        <div className="fixed inset-x-0 bottom-[62px] z-30 flex gap-2 border-t border-border bg-card/95 p-3 backdrop-blur md:hidden">
          {isUnplugged ? null : (
            <Button className="flex-1" size="lg" onClick={() => void tryThisNow()} disabled={creating}>
              {creating ? <Loader2 className="size-5 animate-spin" /> : <FlaskConical className="size-5" />}
              Try This Now
            </Button>
          )}
          {linkedTemplate ? (
            <Button
              className="flex-1"
              size="lg"
              variant="outline"
              onClick={() => void openInStudio(linkedTemplate.id)}
              disabled={creatingStudio}
            >
              {creatingStudio ? <Loader2 className="size-5 animate-spin" /> : <Wand2 className="size-5" />}
              Open in Studio
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
