import * as React from "react";
import { Navigate } from "react-router-dom";
import { api, type AppConfig } from "@/lib/api";
import { useProfile } from "@/contexts/ProfileProvider";
import { LoadingState } from "@/components/States";
import { LoginScreen } from "@/pages/Login";
import { SetupWizard } from "@/components/SetupWizard";
import { MigrationScreen } from "@/pages/Migration";

/**
 * `/` is the front door: first-run setup, the legacy upgrade screen, or the
 * logon screen, depending on the server's onboarding state.
 */
export function LaunchPage() {
  const { account, loading } = useProfile();
  const [config, setConfig] = React.useState<AppConfig | null>(null);
  const [configLoading, setConfigLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    api
      .config()
      .then((next) => {
        if (!cancelled) setConfig(next);
      })
      .catch(() => {
        if (!cancelled) setConfig(null);
      })
      .finally(() => {
        if (!cancelled) setConfigLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (configLoading || loading) {
    return (
      <div className="sunny-shell flex min-h-screen items-center justify-center">
        <LoadingState label="Getting things ready…" />
      </div>
    );
  }

  if (account) return <Navigate to={account.role === "parent" ? "/parent" : "/home"} replace />;
  if (config?.needsMigration) return <MigrationScreen />;
  if (config?.needsSetup) return <SetupWizard />;
  return <LoginScreen />;
}
