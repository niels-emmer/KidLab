import * as React from "react";
import { Cpu, KeyRound, Loader2, Mail, RotateCcw, Save, Server, Send } from "lucide-react";
import {
  api,
  type ConfigSource,
  type ParentRuntimeUpdate,
  type ParentSettings,
} from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { errorMessage } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ParentSettings;
  onSaved: () => void;
}

function SourceBadge({ source, overridden }: { source: ConfigSource; overridden?: boolean }) {
  if (overridden) return <Badge variant="mint">Set here</Badge>;
  if (source === "env") return <Badge variant="secondary">From .env</Badge>;
  return <Badge variant="outline">Not set</Badge>;
}

function SaveRow({
  saving,
  onSave,
  onReset,
  saveLabel = "Save",
}: {
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
  saveLabel?: string;
}) {
  return (
    <DialogFooter className="flex-wrap">
      <Button type="button" variant="ghost" onClick={onReset} disabled={saving}>
        <RotateCcw className="size-4" />
        Use .env values
      </Button>
      <DialogClose asChild>
        <Button type="button" variant="outline">
          Cancel
        </Button>
      </DialogClose>
      <Button type="button" onClick={onSave} disabled={saving}>
        {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        {saveLabel}
      </Button>
    </DialogFooter>
  );
}

/* --------------------------------- AI ---------------------------------- */

export function AiSettingsDialog({ open, onOpenChange, settings, onSaved }: DialogProps) {
  const { toast } = useToast();
  const [provider, setProvider] = React.useState("openai");
  const [baseUrl, setBaseUrl] = React.useState("");
  const [model, setModel] = React.useState("");
  const [apiKey, setApiKey] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const llm = settings.runtime.llm;
    setProvider(llm.provider);
    setBaseUrl(llm.baseUrl);
    setModel(llm.model);
    setApiKey("");
  }, [open, settings]);

  function chooseProvider(next: string) {
    setProvider(next);
    const preset = settings.runtime.providers.find((item) => item.id === next);
    if (!preset) return;
    setBaseUrl(preset.baseUrl);
    if (!model.trim() && preset.modelHint) setModel(preset.modelHint);
  }

  async function save() {
    if (!model.trim()) {
      toast({ title: "Choose a model", description: "The model name is required to turn AI help on.", variant: "warning" });
      return;
    }
    if (provider === "custom" && !baseUrl.trim()) {
      toast({ title: "Add a base URL", description: "A custom provider needs its OpenAI-compatible URL.", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const llm: NonNullable<ParentRuntimeUpdate["llm"]> = {
        provider,
        baseUrl: baseUrl.trim() || null,
        model: model.trim(),
      };
      if (apiKey.trim()) llm.apiKey = apiKey.trim();
      await api.updateParentSettings({ runtime: { llm } });
      toast({ title: "AI help saved", description: "Kids can use the new model from the next request.", variant: "success" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Couldn't save AI help", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    setSaving(true);
    try {
      await api.updateParentSettings({
        runtime: { llm: { provider: null, baseUrl: null, apiKey: null, model: null } },
      });
      toast({ title: "Using the server .env values", variant: "success" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Couldn't reset AI help", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cpu className="size-5 text-primary" />
            AI help
          </DialogTitle>
          <DialogDescription>
            Connect any OpenAI-compatible provider. These values take over from the server's
            <span className="font-mono"> LLM_* </span>
            environment variables; leave fields alone to keep using .env.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="ai-provider">Provider</Label>
              <SourceBadge source={settings.runtime.llm.source} overridden={settings.runtime.llm.overridden} />
            </div>
            <Select value={provider} onValueChange={chooseProvider}>
              <SelectTrigger id="ai-provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {settings.runtime.providers.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-base-url">Base URL</Label>
            <Input
              id="ai-base-url"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.openai.com/v1"
              autoComplete="url"
            />
            <p className="text-xs text-muted-foreground">
              Blank uses https://api.openai.com/v1. Local model servers work too (for example
              http://127.0.0.1:11434/v1).
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-model">Model</Label>
            <Input
              id="ai-model"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="gpt-4o-mini"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="ai-key" className="flex items-center gap-2">
                <KeyRound className="size-4" />
                API key
              </Label>
              <Badge variant={settings.runtime.llm.apiKeySet ? "mint" : "secondary"}>
                {settings.runtime.llm.apiKeySet ? "key set" : "no key"}
              </Badge>
            </div>
            <Input
              id="ai-key"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              autoComplete="off"
              placeholder={
                settings.runtime.llm.apiKeySet
                  ? "Leave blank to keep the current key"
                  : "Paste the provider's API key"
              }
            />
            <p className="text-xs text-muted-foreground">
              Stored only in this server's local database. It is never shown again after saving.
            </p>
          </div>
        </div>

        <SaveRow saving={saving} onSave={() => void save()} onReset={() => void reset()} saveLabel="Save AI help" />
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------- Email --------------------------------- */

export function EmailSettingsDialog({ open, onOpenChange, settings, onSaved }: DialogProps) {
  const { toast } = useToast();
  const [host, setHost] = React.useState("");
  const [port, setPort] = React.useState("587");
  const [secure, setSecure] = React.useState(false);
  const [user, setUser] = React.useState("");
  const [pass, setPass] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [appUrl, setAppUrl] = React.useState("");
  const [testTo, setTestTo] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const email = settings.runtime.email;
    setHost(email.host);
    setPort(String(email.port));
    setSecure(email.secure);
    setUser(email.user);
    setPass("");
    setFrom(email.from);
    setAppUrl(settings.runtime.links.value);
    setTestTo(email.from);
  }, [open, settings]);

  async function save() {
    const portNumber = Number(port);
    if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
      toast({ title: "Choose a valid port", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const smtp: NonNullable<ParentRuntimeUpdate["smtp"]> = {
        host: host.trim(),
        port: portNumber,
        secure,
        user: user.trim(),
        from: from.trim(),
      };
      if (pass.trim()) smtp.pass = pass.trim();
      await api.updateParentSettings({
        runtime: { smtp, appUrl: appUrl.trim() || null },
      });
      toast({ title: "Email settings saved", variant: "success" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Couldn't save email settings", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    setSaving(true);
    try {
      await api.updateParentSettings({
        runtime: {
          smtp: { host: null, port: null, secure: null, user: null, pass: null, from: null },
          appUrl: null,
        },
      });
      toast({ title: "Using the server .env values", variant: "success" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Couldn't reset email settings", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function sendTest() {
    const to = testTo.trim();
    if (!to) {
      toast({ title: "Add a recipient", description: "Use the address where the test should arrive.", variant: "warning" });
      return;
    }
    setTesting(true);
    try {
      await api.sendTestEmail(to);
      toast({ title: "Test email sent", description: `Check ${to}.`, variant: "success" });
    } catch (err) {
      toast({ title: "Test email failed", description: errorMessage(err), variant: "error" });
    } finally {
      setTesting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="size-5 text-primary" />
            Email &amp; links
          </DialogTitle>
          <DialogDescription>
            Invite and password-reset emails use this SMTP server. The public link is what goes
            into those emails. Both override the matching .env variables when filled in.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="smtp-host">SMTP host</Label>
              <SourceBadge source={settings.runtime.email.source} overridden={settings.runtime.email.overridden} />
            </div>
            <Input
              id="smtp-host"
              value={host}
              onChange={(event) => setHost(event.target.value)}
              placeholder="smtp.example.org"
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="smtp-port">Port</Label>
            <Input
              id="smtp-port"
              type="number"
              min={1}
              max={65535}
              value={port}
              onChange={(event) => setPort(event.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-border px-3">
            <div>
              <Label htmlFor="smtp-secure">Implicit TLS</Label>
              <p className="text-xs text-muted-foreground">Usually on for port 465.</p>
            </div>
            <Switch id="smtp-secure" checked={secure} onCheckedChange={setSecure} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="smtp-user">Username</Label>
            <Input
              id="smtp-user"
              value={user}
              onChange={(event) => setUser(event.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="smtp-pass">Password</Label>
              <Badge variant={settings.runtime.email.passSet ? "mint" : "secondary"}>
                {settings.runtime.email.passSet ? "password set" : "no password"}
              </Badge>
            </div>
            <Input
              id="smtp-pass"
              type="password"
              value={pass}
              onChange={(event) => setPass(event.target.value)}
              autoComplete="off"
              placeholder={settings.runtime.email.passSet ? "Leave blank to keep it" : "SMTP password"}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="smtp-from">From address</Label>
            <Input
              id="smtp-from"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              placeholder="KidLab <kidlab@example.org>"
              autoComplete="off"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="link-base">Public link base</Label>
              <SourceBadge source={settings.runtime.links.source} overridden={settings.runtime.links.source === "settings"} />
            </div>
            <Input
              id="link-base"
              value={appUrl}
              onChange={(event) => setAppUrl(event.target.value)}
              placeholder="https://kidlab.example.org"
              autoComplete="url"
            />
            <p className="text-xs text-muted-foreground">
              Used for invite and reset links. Leave blank to keep using APP_URL.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border-2 border-dashed border-border p-3">
          <Label htmlFor="test-email" className="flex items-center gap-2">
            <Send className="size-4" />
            Send a test email
          </Label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input
              id="test-email"
              type="email"
              value={testTo}
              onChange={(event) => setTestTo(event.target.value)}
              placeholder="you@example.org"
            />
            <Button type="button" variant="outline" onClick={() => void sendTest()} disabled={testing}>
              {testing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Send test
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Save first if you changed the settings. The test uses the saved configuration.
          </p>
        </div>

        <SaveRow saving={saving} onSave={() => void save()} onReset={() => void reset()} saveLabel="Save email" />
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------- Server -------------------------------- */

export function ServerSettingsDialog({ open, onOpenChange, settings, onSaved }: DialogProps) {
  const { toast } = useToast();
  const [ttlDays, setTtlDays] = React.useState("30");
  const [cookieSecure, setCookieSecure] = React.useState<"auto" | "on" | "off">("auto");
  const [trustProxy, setTrustProxy] = React.useState<"env" | "off" | "socket" | "1" | "2">("env");
  const [demoProfiles, setDemoProfiles] = React.useState(false);
  const [timeoutMs, setTimeoutMs] = React.useState("3000");
  const [maxMemoryMb, setMaxMemoryMb] = React.useState("64");
  const [runMax, setRunMax] = React.useState("60");
  const [mentorMax, setMentorMax] = React.useState("30");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const server = settings.runtime.server;
    setTtlDays(String(server.sessionTtlDays));
    setCookieSecure(server.cookieSecure);
    setTrustProxy(server.trustProxy);
    setDemoProfiles(server.demoProfiles);
    setTimeoutMs(String(server.sandboxTimeoutMs));
    setMaxMemoryMb(String(server.sandboxMaxMemoryMb));
    setRunMax(String(server.rateLimitRunMax));
    setMentorMax(String(server.rateLimitMentorMax));
  }, [open, settings]);

  function numberOrNull(value: string): number | null {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  }

  async function save() {
    const ttl = numberOrNull(ttlDays);
    const timeout = numberOrNull(timeoutMs);
    const memory = numberOrNull(maxMemoryMb);
    const run = numberOrNull(runMax);
    const mentor = numberOrNull(mentorMax);
    if (ttl === null || timeout === null || memory === null || run === null || mentor === null) {
      toast({ title: "Use positive numbers", description: "Every setting here needs a whole number above zero.", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      await api.updateParentSettings({
        runtime: {
          network: { trustProxy: trustProxy === "env" ? null : trustProxy },
          session: { ttlDays: ttl, cookieSecure },
          seed: { demoProfiles },
          sandbox: { timeoutMs: timeout, maxMemoryMb: memory },
          rateLimit: { runMax: run, mentorMax: mentor },
        },
      });
      toast({ title: "Server settings saved", variant: "success" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Couldn't save server settings", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    setSaving(true);
    try {
      await api.updateParentSettings({
        runtime: {
          network: { trustProxy: null },
          session: { ttlDays: null, cookieSecure: null },
          seed: { demoProfiles: null },
          sandbox: { timeoutMs: null, maxMemoryMb: null },
          rateLimit: { runMax: null, mentorMax: null },
        },
      });
      toast({ title: "Using the server .env values", variant: "success" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Couldn't reset server settings", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Server className="size-5 text-primary" />
            Other server settings
          </DialogTitle>
          <DialogDescription>
            These normally live in .env. Values set here apply immediately unless noted, and a
            blank reset falls back to .env. Reverse-proxy trust is read at server start, so it
            needs a restart.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="session-ttl">Session length (days)</Label>
            <Input
              id="session-ttl"
              type="number"
              min={1}
              max={365}
              value={ttlDays}
              onChange={(event) => setTtlDays(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cookie-secure">Secure cookies</Label>
            <Select value={cookieSecure} onValueChange={(value) => setCookieSecure(value as "auto" | "on" | "off")}>
              <SelectTrigger id="cookie-secure">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto (HTTPS only)</SelectItem>
                <SelectItem value="on">Always on</SelectItem>
                <SelectItem value="off">Always off</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Auto turns Secure cookies on when the link starts with https.</p>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="trust-proxy">Behind a reverse proxy</Label>
            <Select
              value={trustProxy}
              onValueChange={(value) => setTrustProxy(value as "env" | "off" | "socket" | "1" | "2")}
            >
              <SelectTrigger id="trust-proxy">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="env">Use .env (default off)</SelectItem>
                <SelectItem value="off">Off — clients connect directly</SelectItem>
                <SelectItem value="socket">Trust the socket peer</SelectItem>
                <SelectItem value="1">1 proxy hop</SelectItem>
                <SelectItem value="2">2 proxy hops</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Set this when a TLS reverse proxy sits in front, so login rate limits see the real
              visitor. Takes effect on the next server start.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="sandbox-timeout">Sandbox timeout (ms)</Label>
            <Input
              id="sandbox-timeout"
              type="number"
              min={500}
              max={30000}
              value={timeoutMs}
              onChange={(event) => setTimeoutMs(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="sandbox-memory">Sandbox memory (MB)</Label>
            <Input
              id="sandbox-memory"
              type="number"
              min={16}
              max={1024}
              value={maxMemoryMb}
              onChange={(event) => setMaxMemoryMb(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="run-limit">Code runs per minute</Label>
            <Input
              id="run-limit"
              type="number"
              min={1}
              max={10000}
              value={runMax}
              onChange={(event) => setRunMax(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="mentor-limit">AI requests per minute</Label>
            <Input
              id="mentor-limit"
              type="number"
              min={1}
              max={10000}
              value={mentorMax}
              onChange={(event) => setMentorMax(event.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-border px-3 py-2 sm:col-span-2">
            <div>
              <Label htmlFor="demo-profiles">Demo profiles</Label>
              <p className="text-xs text-muted-foreground">
                Adds Alex and Sam on a fresh database. Takes effect at the next server start.
              </p>
            </div>
            <Switch id="demo-profiles" checked={demoProfiles} onCheckedChange={setDemoProfiles} />
          </div>
        </div>

        <SaveRow saving={saving} onSave={() => void save()} onReset={() => void reset()} saveLabel="Save settings" />
      </DialogContent>
    </Dialog>
  );
}
