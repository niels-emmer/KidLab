import * as React from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  ChevronDown,
  Loader2,
  MessageCircleQuestion,
  Send,
  Sparkles,
} from "lucide-react";
import {
  api,
  ApiError,
  type LessonAskState,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { lessonQuestionChips } from "@/lib/lessonQuestions";
import { cn } from "@/lib/utils";

const MAX_QUESTION = 280;

function LessonFaq({
  summary,
  diagramTitle,
  exerciseSlug,
  exerciseTitle,
}: {
  summary: string;
  diagramTitle?: string | null;
  exerciseSlug?: string | null;
  exerciseTitle?: string | null;
}) {
  return (
    <section
      aria-label="Lesson help"
      className="mt-4 rounded-3xl border-[3px] border-border bg-card p-5 shadow-[0_6px_0_hsl(var(--secondary))]"
    >
      <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
        <BookOpen className="size-4" />
        Lesson help (no AI connected)
      </p>
      <div className="mt-3 divide-y divide-border">
        <details className="py-2">
          <summary className="focus-ring cursor-pointer rounded-md py-1 font-bold">
            What is this lesson about?
          </summary>
          <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
        </details>
        {diagramTitle ? (
          <details className="py-2">
            <summary className="focus-ring cursor-pointer rounded-md py-1 font-bold">
              Where is the worked example?
            </summary>
            <p className="mt-1 text-sm text-muted-foreground">
              Look at “{diagramTitle}” in Watch it happen above.
            </p>
          </details>
        ) : null}
        {exerciseSlug ? (
          <details className="py-2">
            <summary className="focus-ring cursor-pointer rounded-md py-1 font-bold">
              What should I try first?
            </summary>
            <p className="mt-1 text-sm text-muted-foreground">
              Try{" "}
              <Link
                to={`/challenges/${exerciseSlug}`}
                className="font-extrabold text-primary hover:underline"
              >
                {exerciseTitle ?? "the matching exercise"}
              </Link>
              . A grown-up can help you if you get stuck.
            </p>
          </details>
        ) : null}
      </div>
    </section>
  );
}

export function LessonAsk({
  slug,
  summary,
  diagramTitle,
  exerciseSlug,
  exerciseTitle,
  llmConfigured,
  ask,
}: {
  slug: string;
  summary: string;
  diagramTitle?: string | null;
  exerciseSlug?: string | null;
  exerciseTitle?: string | null;
  llmConfigured: boolean;
  ask?: LessonAskState | null;
}) {
  const [open, setOpen] = React.useState(false);
  const [used, setUsed] = React.useState(ask?.used ?? 0);
  const [limit, setLimit] = React.useState(ask?.limit ?? 3);
  const [dailyUsed, setDailyUsed] = React.useState(ask?.dailyUsed ?? 0);
  const [dailyLimit, setDailyLimit] = React.useState(ask?.dailyLimit ?? 12);
  const [question, setQuestion] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [answer, setAnswer] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [offline, setOffline] = React.useState(!llmConfigured);

  const remaining = Math.max(0, limit - used);
  const chips = lessonQuestionChips(slug);
  const inputId = `lesson-question-${slug}`;

  React.useEffect(() => {
    if (!llmConfigured) setOffline(true);
  }, [llmConfigured]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending || remaining <= 0) return;
    setSending(true);
    setError(null);
    try {
      const result = await api.askLesson(slug, trimmed);
      setAnswer(result.reply);
      setUsed(result.used);
      setLimit(result.limit);
      if (typeof result.dailyLimit === "number") {
        setDailyLimit(result.dailyLimit);
        setDailyUsed(Math.max(0, result.dailyLimit - (result.dailyRemaining ?? 0)));
      }
      setQuestion("");
    } catch (err) {
      if (err instanceof ApiError) {
        const body = (err.body ?? {}) as {
          error?: { code?: string; message?: string };
          remaining?: number;
          limit?: number;
          used?: number;
          dailyRemaining?: number;
          dailyLimit?: number;
        };
        if (typeof body.limit === "number") setLimit(body.limit);
        if (typeof body.remaining === "number" && typeof body.limit === "number") {
          setUsed(Math.max(0, body.limit - body.remaining));
        }
        if (typeof body.dailyLimit === "number") {
          setDailyLimit(body.dailyLimit);
          if (typeof body.dailyRemaining === "number") {
            setDailyUsed(Math.max(0, body.dailyLimit - body.dailyRemaining));
          }
        }
        if (body.error?.code === "offline") {
          setOffline(true);
          return;
        }
        if (body.error?.code === "lesson_question_limit") {
          setError("That was your last question here. Ask a grown-up, or re-read the example above.");
        } else if (body.error?.code === "lesson_question_daily") {
          setError("That is 12 lesson questions today. Try again tomorrow, or ask a grown-up.");
        } else if (body.error?.code === "ai_limit") {
          setError("The daily AI help limit is used up. Try again tomorrow.");
        } else {
          setError(body.error?.message ?? "Could not ask that right now. Try again.");
        }
      } else {
        setError("Could not ask that right now. Try again.");
      }
    } finally {
      setSending(false);
    }
  }

  if (offline) {
    return (
      <LessonFaq
        summary={summary}
        diagramTitle={diagramTitle}
        exerciseSlug={exerciseSlug}
        exerciseTitle={exerciseTitle}
      />
    );
  }

  return (
    <section
      aria-label="Ask about this lesson"
      className="mt-4 rounded-3xl border-[3px] border-border bg-card p-4 shadow-[0_6px_0_hsl(var(--secondary))] sm:p-5"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={`${inputId}-panel`}
        className="focus-ring flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border-2 border-border bg-background px-4 text-left transition-colors hover:border-accent-sky/60"
      >
        <span className="inline-flex min-w-0 items-center gap-2 font-extrabold">
          <MessageCircleQuestion className="size-5 shrink-0 text-[hsl(var(--accent-sky))]" />
          <span className="min-w-0">Still unclear? Ask about this lesson</span>
        </span>
        <ChevronDown
          className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open ? (
        <div id={`${inputId}-panel`} className="mt-4 space-y-4">
          {remaining > 0 ? (
            <>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
                  Try one of these
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {chips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void send(chip)}
                      disabled={sending}
                      className="focus-ring min-h-11 rounded-full border-2 border-border bg-background px-3 py-2 text-left text-sm font-bold transition-colors hover:border-accent-sky/60 disabled:opacity-60"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <p aria-live="polite" className="text-sm font-bold text-muted-foreground">
                {remaining} of {limit} questions left for this lesson
                <span className="font-semibold"> · {Math.max(0, dailyLimit - dailyUsed)} left today</span>
              </p>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void send(question);
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <label htmlFor={inputId} className="sr-only">
                  Your question about this lesson
                </label>
                <input
                  id={inputId}
                  type="text"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  maxLength={MAX_QUESTION}
                  placeholder="Type your question…"
                  autoComplete="off"
                  className="focus-ring h-12 min-w-0 flex-1 rounded-xl border-2 border-border bg-background px-3 text-[16px] text-foreground placeholder:text-muted-foreground"
                />
                <Button
                  type="submit"
                  size="lg"
                  className="shrink-0"
                  disabled={sending || question.trim().length === 0}
                >
                  {sending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}
                  Ask
                </Button>
              </form>
            </>
          ) : (
            <p role="status" className="rounded-2xl bg-accent-sunshine-soft p-4 text-[15px] font-semibold">
              That was your last question here. Ask a grown-up, or re-read the example above.
            </p>
          )}

          {error ? (
            <p role="alert" className="rounded-2xl border-2 border-warning-fill/50 bg-accent-sunshine-soft p-3 text-sm font-semibold text-foreground">
              {error}
            </p>
          ) : null}

          {answer ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-accent-sky/40 bg-accent-sky-soft p-4"
            >
              <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#0B3A55] dark:text-accent-sky">
                <Sparkles className="size-4" />
                Byte says
              </p>
              <div className="mt-2 text-[16px] leading-relaxed text-foreground">
                <Markdown>{answer}</Markdown>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
