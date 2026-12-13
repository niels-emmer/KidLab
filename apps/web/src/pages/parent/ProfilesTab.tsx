import * as React from "react";
import { KeyRound, Loader2, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { api, type AdminProfile, type Tier } from "@/lib/api";
import { tierLabel, useProfile } from "@/contexts/ProfileProvider";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { errorMessage } from "@/lib/utils";

const AVATARS = ["🦊", "🐼", "🦄", "🐙", "🦖", "🐱", "🚀", "🌟", "🐸", "🐝", "🦋", "🐢"];

interface ProfileForm {
  name: string;
  avatar: string;
  tier: Tier;
  dailyAiLimit: string;
}

const EMPTY_FORM: ProfileForm = { name: "", avatar: "🦊", tier: "explorer", dailyAiLimit: "50" };

export function ProfilesTab() {
  const { toast } = useToast();
  const { refresh } = useProfile();
  const [profiles, setProfiles] = React.useState<AdminProfile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminProfile | null>(null);
  const [form, setForm] = React.useState<ProfileForm>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<AdminProfile | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [passwordTarget, setPasswordTarget] = React.useState<AdminProfile | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProfiles(await api.listProfiles());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEdit(profile: AdminProfile) {
    setEditing(profile);
    setForm({
      name: profile.name,
      avatar: profile.avatar,
      tier: profile.tier,
      dailyAiLimit: String(profile.dailyAiLimit),
    });
    setFormOpen(true);
  }

  async function submit() {
    if (!form.name.trim()) {
      toast({ title: "Give the profile a name", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const limit = Number(form.dailyAiLimit);
      const dailyAiLimit = Number.isFinite(limit) && limit >= 0 ? Math.round(limit) : undefined;
      if (editing) {
        const updated = await api.updateProfile(editing.id, {
          name: form.name.trim(),
          avatar: form.avatar,
          tier: form.tier,
          dailyAiLimit,
        });
        setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        toast({ title: "Profile updated", variant: "success" });
      } else {
        const created = await api.createProfile({
          name: form.name.trim(),
          avatar: form.avatar,
          tier: form.tier,
          dailyAiLimit,
        });
        setProfiles((prev) => [...prev, created]);
        toast({ title: "Profile added", variant: "success" });
      }
      setFormOpen(false);
      void refresh();
    } catch (err) {
      toast({ title: "Couldn't save the profile", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteProfile(deleteTarget.id);
      setProfiles((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast({ title: "Profile removed", variant: "success" });
      setDeleteTarget(null);
      void refresh();
    } catch (err) {
      toast({ title: "Couldn't remove the profile", description: errorMessage(err), variant: "error" });
    } finally {
      setDeleting(false);
    }
  }

  async function claim(profile: AdminProfile) {
    try {
      const result = await api.claimProfile(profile.id);
      try {
        await navigator.clipboard.writeText(result.code);
      } catch {
        /* show it regardless */
      }
      toast({
        title: `Claim code for ${profile.name}`,
        description: `${result.code} (copied) — works once, expires ${new Date(result.expiresAt).toLocaleDateString()}.`,
        variant: "success",
      });
    } catch (err) {
      toast({ title: "Couldn't make a code", description: errorMessage(err), variant: "error" });
    }
  }

  async function savePassword() {
    if (!passwordTarget?.accountId) return;
    if (!newPassword) {
      toast({ title: "Choose a password", variant: "warning" });
      return;
    }
    setSavingPassword(true);
    try {
      await api.setKidPassword(passwordTarget.accountId, newPassword);
      toast({ title: `Password changed for ${passwordTarget.name}`, variant: "success" });
      setPasswordTarget(null);
      setNewPassword("");
    } catch (err) {
      toast({ title: "Couldn't change the password", description: errorMessage(err), variant: "error" });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[15px] text-muted-foreground">
          Add a learner, choose their tier, and set a daily AI help limit.
        </p>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="size-4" />
          Add profile
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading profiles…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : profiles.length === 0 ? (
        <EmptyState title="No profiles yet" message="Add the first learner to get started." />
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {profiles.map((profile) => (
            <li key={profile.id} className="flex items-center gap-3 p-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-2xl">
                {profile.avatar}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{profile.name}</p>
                <p className="text-xs leading-snug text-muted-foreground">
                  {profile.hasAccount ? (
                    <>login: <span className="font-mono">{profile.username}</span></>
                  ) : (
                    "no login yet"
                  )}
                  {" · "}
                  {profile.aiUsedToday} of {profile.dailyAiLimit} AI helps used today
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge variant={profile.tier === "explorer" ? "accent" : "default"}>
                  {tierLabel(profile.tier)}
                </Badge>
                <Badge variant="secondary">{profile.status.name}</Badge>
                <div className="flex items-center gap-1">
                  {profile.hasAccount ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Set a password for ${profile.name}`}
                      onClick={() => {
                        setPasswordTarget(profile);
                        setNewPassword("");
                      }}
                    >
                      <KeyRound className="size-4" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Get a claim code for ${profile.name}`}
                      onClick={() => void claim(profile)}
                    >
                      <KeyRound className="size-4 text-primary" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" aria-label={`Edit ${profile.name}`} onClick={() => openEdit(profile)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${profile.name}`}
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteTarget(profile)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserRound className="size-5 text-primary" />
              {editing ? "Edit profile" : "Add a profile"}
            </DialogTitle>
            <DialogDescription>
              Profiles keep each learner's projects and AI usage separate.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Name</Label>
              <Input
                id="profile-name"
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="e.g. Robin"
              />
            </div>

            <div className="space-y-2">
              <Label>Avatar</Label>
              <div className="flex flex-wrap gap-2">
                {AVATARS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, avatar: emoji }))}
                    aria-pressed={form.avatar === emoji}
                    className={
                      "focus-ring flex size-10 items-center justify-center rounded-lg border-2 text-xl " +
                      (form.avatar === emoji ? "border-primary bg-primary/10" : "border-border")
                    }
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-tier">Tier</Label>
                <Select
                  value={form.tier}
                  onValueChange={(value) => setForm((prev) => ({ ...prev, tier: value as Tier }))}
                >
                  <SelectTrigger id="profile-tier">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="explorer">Explorer</SelectItem>
                    <SelectItem value="builder">Builder</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-limit">Daily AI help limit</Label>
                <Input
                  id="profile-limit"
                  type="number"
                  min={0}
                  value={form.dailyAiLimit}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, dailyAiLimit: event.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={() => void submit()} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {editing ? "Save changes" : "Add profile"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordTarget !== null} onOpenChange={(open) => !open && setPasswordTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="size-5 text-primary" />
              Set a password for {passwordTarget?.name}
            </DialogTitle>
            <DialogDescription>
              Use this when a kid has no email or forgot their password. At least 8 characters,
              not a common word.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="New password"
            aria-label="New password"
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={() => void savePassword()} disabled={savingPassword}>
              {savingPassword ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
              Save password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {deleteTarget?.name}?</DialogTitle>
            <DialogDescription>
              Their projects and mentor history will be deleted from this server. This can't be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep profile</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
