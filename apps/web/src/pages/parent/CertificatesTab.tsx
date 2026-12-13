import * as React from "react";
import { Link } from "react-router-dom";
import { Award, ExternalLink, Trophy } from "lucide-react";
import { api, type ParentCertificates } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/States";
import { certificateDate } from "@/components/CertificateSheet";

/**
 * Grown-ups certificate list. A parent can open any child's print view; the
 * name shown is the snapshot captured at issue, so a later rename never rewrites
 * an already-issued certificate.
 */
export function CertificatesTab() {
  const [data, setData] = React.useState<ParentCertificates | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [kid, setKid] = React.useState<string>("all");

  const load = React.useCallback(async () => {
    setError(null);
    try {
      setData(await api.parentCertificates());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load certificates.");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <LoadingState label="Loading family certificates…" />;

  const visible =
    kid === "all" ? data.certificates : data.certificates.filter((row) => row.profileId === kid);
  const kidsById = new Map(data.kids.map((profile) => [profile.id, profile]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-[15px] font-semibold text-muted-foreground">
          Chapter and final certificates are issued automatically when a child finishes the work.
          Open any one to reprint it — the name is the one captured when it was issued.
        </p>
        <label className="flex items-center gap-2 text-sm font-bold">
          <span>Child</span>
          <select
            value={kid}
            onChange={(event) => setKid(event.target.value)}
            className="focus-ring min-h-11 rounded-xl border-2 border-border bg-card px-3 font-bold"
          >
            <option value="all">All kids</option>
            {data.kids.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.avatar} {profile.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-border bg-card p-8 text-center">
          <Award className="mx-auto size-9 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 text-lg font-extrabold">No certificates yet</h2>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            They appear here as each child completes a chapter on the Road to Coding.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {visible.map((certificate) => {
            const payload = certificate.payload;
            const isFinal = payload.kind === "final";
            const child = kidsById.get(certificate.profileId);
            return (
              <li
                key={certificate.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-border bg-card p-4"
              >
                <span
                  className={
                    isFinal
                      ? "flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-sunshine-soft text-[hsl(var(--accent-sunshine))]"
                      : "flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-sky-soft text-[hsl(var(--accent-sky))]"
                  }
                  aria-hidden
                >
                  {isFinal ? <Trophy className="size-5" /> : <Award className="size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-extrabold">
                      {child ? `${child.avatar} ${certificate.childName}` : certificate.childName}
                    </span>
                    <Badge variant={isFinal ? "sunshine" : "sky"}>
                      {isFinal ? "Final" : `Chapter ${payload.chapterOrder}`}
                    </Badge>
                    <Badge variant="secondary">{certificate.statusName}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-muted-foreground">
                    {isFinal ? payload.roadTitle : payload.chapterTitle} ·{" "}
                    {certificateDate(certificate.issuedAt)} · No. {certificate.serial}
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/certificates/${certificate.id}`}>
                    <ExternalLink className="size-4" aria-hidden />
                    Open
                  </Link>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
