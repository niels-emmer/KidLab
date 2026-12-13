import * as React from "react";
import { Link } from "react-router-dom";
import { Award, Map as MapIcon, Printer, Trophy } from "lucide-react";
import { api, type Certificate } from "@/lib/api";
import { PageHeading } from "@/components/AppShell";
import { Mascot } from "@/components/Art";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/States";
import { certificateDate } from "@/components/CertificateSheet";

function CertificateCard({ certificate }: { certificate: Certificate }) {
  const payload = certificate.payload;
  const isFinal = payload.kind === "final";
  return (
    <li className="flex flex-col gap-3 rounded-3xl border-2 border-border bg-card p-5 shadow-e1">
      <div className="flex items-start gap-3">
        <span
          className={
            isFinal
              ? "flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]"
              : "flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent-sky-soft text-[hsl(var(--accent-sky))]"
          }
          aria-hidden
        >
          {isFinal ? <Trophy className="size-6" /> : <Award className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isFinal ? "sunshine" : "sky"}>
              {isFinal ? "Final certificate" : `Chapter ${payload.chapterOrder}`}
            </Badge>
            <Badge variant="secondary">{certificate.statusName}</Badge>
          </div>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight">
            {isFinal ? payload.roadTitle : payload.chapterTitle}
          </h2>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            {payload.lessonCount} {payload.lessonCount === 1 ? "lesson" : "lessons"} mastered ·{" "}
            {certificateDate(certificate.issuedAt)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
          No. {certificate.serial}
        </span>
        <Button asChild size="sm">
          <Link to={`/certificates/${certificate.id}`}>
            <Printer className="size-4" aria-hidden />
            Open &amp; print
          </Link>
        </Button>
      </div>
    </li>
  );
}

/** The child's certificate shelf. Certificates are issued by the server, never here. */
export function CertificatesPage() {
  const [certificates, setCertificates] = React.useState<Certificate[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setError(null);
    try {
      const res = await api.getCertificates();
      setCertificates(res.certificates);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your certificates.");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (error)
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  if (!certificates) return <LoadingState label="Opening your certificate folder…" />;

  return (
    <div className="mx-auto max-w-4xl pb-8">
      <PageHeading
        eyebrow="Keep them forever"
        title="My certificates"
        description="Every chapter you finish earns a keepsake you can print. Finish all six chapters for the final Road to Coding certificate."
        icon={
          <span className="flex size-14 items-center justify-center rounded-2xl bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]">
            <Award className="size-8" aria-hidden />
          </span>
        }
      />

      {certificates.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-border bg-card p-8 text-center">
          <Mascot mood="hi" className="h-24 w-24" />
          <h2 className="text-xl font-extrabold">Your first certificate is one chapter away</h2>
          <p className="max-w-md text-[15px] font-semibold text-muted-foreground">
            Finish every lesson and exercise in a chapter. The moment the last one is done, your
            certificate appears here.
          </p>
          <Button asChild className="mt-1">
            <Link to="/road">
              <MapIcon className="size-4" aria-hidden />
              Go to my road
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4">
          {certificates.map((certificate) => (
            <CertificateCard key={certificate.id} certificate={certificate} />
          ))}
        </ul>
      )}

      <p className="mt-6 text-center text-sm font-semibold text-muted-foreground">
        A KidLab certificate is a family keepsake, not an official qualification.
      </p>
    </div>
  );
}
