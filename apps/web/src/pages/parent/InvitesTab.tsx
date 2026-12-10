import * as React from "react";
import { Check, Copy, Loader2, Mail, Plus, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { api, type CreatedInvite, type Invite, type Tier } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { errorMessage } from "@/lib/utils";

const AVATARS = ["🦊", "🐼", "🦄", "🐙", "🦖", "🐱", "🚀", "🌟", "🐸", "🐝", "🦋", "🐢"];

export function InvitesTab() {
  const { toast } = useToast();
  const [invites, setInvites] = React.useState<Invite[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [name, setName] = React.useState("");
  const [avatar, setAvatar] = React.useState("🦊");
  const [tier, setTier] = React.useState<Tier>("explorer");
  const [email, setEmail] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [created, setCreated] = React.useState<CreatedInvite | null>(null);
  const [copied, setCopied] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setInvites(await api.listInvites());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast({ title: "Give the invite a name", variant: "warning" });
      return;
    }
    setCreating(true);
    try {
      const result = await api.createInvite({
        name: name.trim(),
        avatar,
        tier,
        email: email.trim() || undefined,
      });
      setCreated(result.invite);
      setName("");
      setEmail("");
      setCopied(false);
      toast({
        title: result.invite.emailSent ? "Invite emailed" : "Invite created",
        description: result.invite.emailSent ? undefined : "Copy the code and share it in chat.",
        variant: "success",
      });
      await load();
    } catch (err) {
      toast({ title: "Couldn't create invite", description: errorMessage(err), variant: "error" });
    } finally {
      setCreating(false);
    }
  }

  async function revoke(invite: Invite) {
    try {
      await api.revokeInvite(invite.id);
      toast({ title: "Invite revoked", variant: "success" });
      await load();
    } catch (err) {
      toast({ title: "Couldn't revoke", description: errorMessage(err), variant: "error" });
    }
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* the code is visible anyway */
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <UserPlus className="size-5 text-primary" />
          <h3 className="font-bold">Invite a kid</h3>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          They'll pick their own username and password. Send the code in chat, or add an email to
          mail them a link.
        </p>

        <form onSubmit={create} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="invite-name">Name</Label>
            <Input
              id="invite-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Robin"
              maxLength={24}
            />
          </div>
          <div className="space-y-2">
            <Label>How do they like to play?</Label>
            <Select value={tier} onValueChange={(v) => setTier(v as Tier)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="explorer">🌱 Explorer (taps and picks)</SelectItem>
                <SelectItem value="builder">🔧 Builder (types code)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-email">Email (optional)</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Pick a picture</Label>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatar(emoji)}
                  aria-pressed={avatar === emoji}
                  aria-label={`Choose ${emoji}`}
                  className={
                    "focus-ring flex size-12 items-center justify-center rounded-xl border-2 text-2xl transition-colors " +
                    (avatar === emoji ? "border-primary bg-primary/10" : "border-border hover:border-primary/50")
                  }
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={creating}>
              {creating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create invite
            </Button>
          </div>
        </form>

        {created ? (
          <div className="mt-4 rounded-xl border-2 border-primary/40 bg-primary/5 p-4">
            <p className="text-sm font-semibold">Invite for {created.name}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="rounded-lg bg-card px-3 py-2 text-lg font-bold tracking-widest">
                {created.code}
              </code>
              <Button variant="outline" size="sm" onClick={() => void copy()}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {created.emailSent
                ? "A link was emailed too. "
                : email.trim() && !created.emailSent
                  ? "Email could not be sent (SMTP off), so share the code. "
                  : ""}
              Works once and expires {new Date(created.expiresAt).toLocaleDateString()}.
            </p>
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold">All invites</h3>
          <Button variant="ghost" size="sm" onClick={() => void load()}>
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        </div>

        {loading ? (
          <LoadingState label="Loading invites…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : invites.length === 0 ? (
          <EmptyState title="No invites yet" message="Create one above to bring a kid on board." />
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {invites.map((invite) => (
              <li key={invite.id} className="flex items-center gap-3 py-3">
                <span className="text-2xl" aria-hidden>
                  {invite.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{invite.name}</p>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge
                      variant={
                        invite.status === "pending"
                          ? "mint"
                          : invite.status === "used"
                            ? "grape"
                            : "secondary"
                      }
                    >
                      {invite.status}
                    </Badge>
                    {invite.email ? (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="size-3" />
                        {invite.email}
                      </span>
                    ) : null}
                    <span>expires {new Date(invite.expiresAt).toLocaleDateString()}</span>
                  </p>
                </div>
                {invite.status === "pending" ? (
                  <Button variant="ghost" size="icon" aria-label={`Revoke invite for ${invite.name}`} onClick={() => void revoke(invite)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
