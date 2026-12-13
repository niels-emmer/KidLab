import * as React from "react";
import { Bot, ScrollText } from "lucide-react";
import { api, type Lesson, type MentorLog, type Profile } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { formatDateTime, errorMessage } from "@/lib/utils";

const MODE_LABELS: Record<MentorLog["mode"], string> = {
  explain: "Explain",
  debug: "Debug",
  hint: "Hint",
  challenge: "Challenge",
  lesson: "Lesson question",
};

export function LogsTab() {
  const [profiles, setProfiles] = React.useState<Profile[]>([]);
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [filter, setFilter] = React.useState("all");
  const [logs, setLogs] = React.useState<MentorLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    api
      .listProfiles()
      .then(setProfiles)
      .catch(() => setProfiles([]));
    api
      .listLessons()
      .then(setLessons)
      .catch(() => setLessons([]));
  }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLogs(await api.mentorLogs(filter === "all" ? undefined : filter));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">
          Every mentor conversation is logged here so you can see the code, the question, and the
          reply. Logs stay on this home server.
        </p>
        <div className="w-full sm:w-56">
          <label htmlFor="log-profile" className="sr-only">
            Filter logs by profile
          </label>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger id="log-profile" aria-label="Filter logs by profile">
              <SelectValue placeholder="All profiles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All profiles</SelectItem>
              {profiles.map((profile) => (
                <SelectItem key={profile.id} value={profile.id}>
                  {profile.avatar} {profile.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading mentor logs…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No mentor conversations yet"
          message="When a learner asks the AI mentor for help, it will show up here."
        />
      ) : (
        <ul className="space-y-3">
          {logs.map((log) => {
            const profile = profiles.find((p) => p.id === log.profileId);
            const lessonTitle = lessons.find((lesson) => lesson.slug === log.lessonSlug)?.title;
            return (
              <li key={log.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Bot className="size-4" />
                  </span>
                  <span className="font-semibold">
                    {profile ? `${profile.avatar} ${profile.name}` : log.profileId}
                  </span>
                  <Badge variant="secondary">
                    {log.kind === "lesson"
                      ? `Lesson question — ${lessonTitle ?? log.lessonSlug ?? "lesson"}`
                      : MODE_LABELS[log.mode]}
                  </Badge>
                  <Badge variant={log.provider === "llm" ? "default" : "accent"}>
                    {log.provider === "llm" ? "AI mentor" : "Local hints"}
                  </Badge>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>

                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        Question
                      </p>
                      <p className="mt-1 text-sm">{log.question || "(no question text)"}</p>
                    </div>
                    {log.kind === "mentor" ? (
                      <details className="rounded-lg border border-border bg-muted/40 p-3">
                        <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-muted-foreground">
                          Code snapshot
                        </summary>
                        <div className="mt-2 space-y-2">
                          {(["html", "css", "js"] as const).map((key) => (
                            <div key={key}>
                              <p className="text-[11px] font-bold uppercase text-muted-foreground">
                                {key}
                              </p>
                              <pre className="scrollbar-thin mt-1 max-h-40 overflow-auto rounded-xl border border-border bg-muted p-3 font-mono text-[13px] text-foreground">
                                {log.code?.[key] || "(empty)"}
                              </pre>
                            </div>
                          ))}
                        </div>
                      </details>
                    ) : null}
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      <ScrollText className="size-3.5" />
                      Reply
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{log.reply}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
