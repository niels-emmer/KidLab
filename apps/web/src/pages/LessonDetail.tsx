import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FlaskConical, Loader2, PlayCircle } from "lucide-react";
import { api, type Lesson } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { Diagram } from "@/components/Diagram";
import { ErrorState, LoadingState } from "@/components/States";
import { tierBadgeTone, tierName } from "@/pages/Learn";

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
      <div className="overflow-hidden rounded-xl border border-border bg-black">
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
        <p className="bg-card px-4 py-2 text-xs text-muted-foreground">
          Local video from your home server: {lesson.videoPath}
        </p>
      </div>
    );
  }

  if (lesson.videoUrl) {
    const id = youtubeId(lesson.videoUrl);
    if (id) {
      return (
        <div className="overflow-hidden rounded-xl border border-border bg-black">
          <iframe
            title={`Video for ${lesson.title}`}
            src={`https://www.youtube-nocookie.com/embed/${id}`}
            className="aspect-video w-full"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <p className="bg-card px-4 py-2 text-xs text-muted-foreground">
            Privacy-enhanced YouTube embed (no cookies until you press play).
          </p>
        </div>
      );
    }
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-black">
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
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLesson(await api.getLesson(slug));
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

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        to="/learn"
        className="focus-ring inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        All lessons
      </Link>

      <header className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={tierBadgeTone(lesson.tier)}>{tierName(lesson.tier)}</Badge>
            {hasVideo ? (
              <Badge variant="secondary">
                <PlayCircle className="size-3.5" />
                Video
              </Badge>
            ) : null}
            {isUnplugged ? <Badge variant="accent">Unplugged</Badge> : null}
          </div>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{lesson.title}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{lesson.summary}</p>
        </div>
        {isUnplugged ? null : (
          <Button
            size="lg"
            onClick={() => void tryThisNow()}
            disabled={creating}
            className="shrink-0"
          >
            {creating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FlaskConical className="size-4" />
            )}
            Try This Now
          </Button>
        )}
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <article className="min-w-0">
          <Markdown>{lesson.contentMd}</Markdown>
        </article>

        <aside className="space-y-6">
          {hasVideo ? (
            <section aria-label="Lesson video">
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
                Watch
              </h2>
              <VideoSection lesson={lesson} />
            </section>
          ) : null}

          {lesson.diagram ? (
            <section aria-label="Lesson diagram">
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
                How it works
              </h2>
              <Diagram diagram={lesson.diagram} />
            </section>
          ) : null}

          <section className="rounded-xl border border-primary/30 bg-primary/5 p-5">
            <h2 className="text-base font-bold">
              {isUnplugged ? "Do this one together" : "Ready to build?"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {isUnplugged
                ? "This module is unplugged on purpose — no screen needed. Grab a grown-up and work through the cards, then take the matching challenge."
                : "Start from this lesson's code in the Studio, then make it your own."}
            </p>
            {isUnplugged ? (
              <Link to="/challenges" className="mt-3 block">
                <Button className="w-full" variant="outline">
                  Go to the challenges
                </Button>
              </Link>
            ) : (
              <Button className="mt-3 w-full" onClick={() => void tryThisNow()} disabled={creating}>
                {creating ? <Loader2 className="size-4 animate-spin" /> : <FlaskConical className="size-4" />}
                Try This Now
              </Button>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
