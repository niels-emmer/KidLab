import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { api, type Certificate } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/States";
import { CertificateSheet } from "@/components/CertificateSheet";
import { useProfile } from "@/contexts/ProfileProvider";

/**
 * The print view. Deliberately plain: the certificate itself is black on white
 * and `index.css` sizes `.certificate-sheet` to one A4 or Letter page, so the
 * browser header/footer is the only thing the print dialog needs to turn off.
 */
export function CertificatePrintPage() {
  const { id } = useParams<{ id: string }>();
  const { account } = useProfile();
  const [certificate, setCertificate] = React.useState<Certificate | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const backTo = account?.role === "parent" ? "/parent?tab=certificates" : "/certificates";

  const load = React.useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await api.getCertificate(id);
      setCertificate(res.certificate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this certificate.");
    }
  }, [id]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (error)
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  if (!certificate) return <LoadingState label="Getting your certificate ready…" />;

  return (
    <div className="certificate-print-page mx-auto max-w-4xl">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" asChild>
          <Link to={backTo}>
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-muted-foreground">
            Fits one A4 or Letter page. Turn off browser headers and footers.
          </p>
          <Button onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Print
          </Button>
        </div>
      </div>

      <div className="certificate-screen-wrap flex justify-center rounded-3xl bg-secondary/60 p-3 print:bg-white print:p-0">
        <CertificateSheet certificate={certificate} />
      </div>
    </div>
  );
}
