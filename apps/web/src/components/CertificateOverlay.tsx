import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { Award, ArrowRight, Sparkles, Trophy } from "lucide-react";
import { api, type Certificate } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const CONFETTI_COLORS = ["#FF7A45", "#FFC53D", "#3DDC97", "#4CC9F0", "#7C5CFF", "#FF5CA8"];

function ProgressConfetti() {
  // CSS confetti only — no animation library — and the global
  // `prefers-reduced-motion` rule collapses it to a static moment.
  return (
    <div className="confetti-layer pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 28 }, (_, index) => (
        <span
          key={index}
          className="confetti-piece"
          style={{
            left: `${(index * 37) % 100}%`,
            animationDelay: `${(index % 9) * 80}ms`,
            background: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
          }}
        />
      ))}
    </div>
  );
}

/**
 * The chapter-complete celebration (P5).
 *
 * It fires only when the server says a chapter certificate exists and its
 * `seen_at` marker is still null, so it appears once per chapter per profile and
 * never again on another device. Dismissing records the marker on the server;
 * the certificate itself is issued by `ensureLessonMastery`, never by this UI.
 */
export function CertificateOverlay() {
  const { profile, isParent } = useProfile();
  const location = useLocation();
  const [certificate, setCertificate] = React.useState<Certificate | null>(null);
  const [open, setOpen] = React.useState(false);
  const dismissed = React.useRef(new Set<string>());

  const refresh = React.useCallback(async () => {
    if (!profile || isParent) return;
    try {
      const { pending } = await api.getCertificates();
      if (pending && !dismissed.current.has(pending.id)) {
        setCertificate(pending);
        setOpen(true);
      }
    } catch {
      /* A celebration is never worth breaking the page for. */
    }
  }, [profile?.id, isParent]);

  React.useEffect(() => {
    void refresh();
  }, [refresh, location.pathname]);

  React.useEffect(() => {
    const onChange = () => void refresh();
    window.addEventListener("kidlab:progress", onChange);
    return () => window.removeEventListener("kidlab:progress", onChange);
  }, [refresh]);

  async function dismiss() {
    const current = certificate;
    setOpen(false);
    setCertificate(null);
    if (!current) return;
    dismissed.current.add(current.id);
    try {
      await api.markCertificateSeen(current.id);
    } catch {
      /* It may show once more; the next dismissal retries. */
    }
  }

  if (!certificate) return null;

  const payload = certificate.payload;
  const isFinal = payload.kind === "final";
  const title = isFinal
    ? "You finished the whole road!"
    : `Chapter ${payload.chapterOrder} — ${payload.chapterTitle}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) void dismiss();
      }}
    >
      <DialogContent
        className="left-0 top-0 h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 place-items-center overflow-y-auto rounded-none border-0 bg-transparent p-4 shadow-none"
        aria-label="Chapter complete"
      >
        <ProgressConfetti />
        <DialogTitle className="sr-only">Chapter complete</DialogTitle>
        <DialogDescription className="sr-only">
          {certificate.childName} finished {title}. A certificate has been added to My certificates.
        </DialogDescription>

        <div className="relative w-full max-w-lg overflow-hidden rounded-[32px] border-4 border-accent-sunshine bg-card p-6 text-center shadow-e3 sm:p-8">
          <Badge variant="sunshine" className="gap-1.5">
            <Sparkles className="size-4" aria-hidden />
            {isFinal ? "Road complete" : "Chapter complete"}
          </Badge>

          <div className="mx-auto mt-5 flex size-20 items-center justify-center rounded-full bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]">
            {isFinal ? <Trophy className="size-11" aria-hidden /> : <Award className="size-11" aria-hidden />}
          </div>

          <p className="mt-4 text-sm font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {certificate.childName}, you finished
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
          {!isFinal ? (
            <p className="mt-2 text-[15px] font-semibold text-muted-foreground">
              {payload.themeLine}
            </p>
          ) : (
            <p className="mt-2 text-[15px] font-semibold text-muted-foreground">
              All six chapters are done. Your final certificate is ready to print.
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Badge variant="accent">Status: {certificate.statusName}</Badge>
            <Badge variant="secondary">
              {payload.lessonCount} {payload.lessonCount === 1 ? "lesson" : "lessons"} mastered
            </Badge>
          </div>

          {!isFinal && payload.nextChapterTitle ? (
            <p className="mt-4 flex items-center justify-center gap-1.5 text-sm font-bold">
              <ArrowRight className="size-4 shrink-0" aria-hidden />
              Next: {payload.nextChapterTitle}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            <Button variant="outline" onClick={() => void dismiss()}>
              Nice!
            </Button>
            <Button asChild>
              <Link to={`/certificates/${certificate.id}`} onClick={() => void dismiss()}>
                <Award className="size-4" aria-hidden />
                See my certificate
              </Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
