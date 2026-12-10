"use client";

import { useState } from "react";
import { Lock, LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { AuthConfig, AuthSession } from "@/lib/auth";
import { verifyLogin } from "@/lib/auth";

export function LoginControls({
  config,
  session,
  onLogin,
  onLogout,
}: {
  config: AuthConfig | null;
  session: AuthSession | null;
  /** Password is passed only to unlock encrypted Export→GitHub credentials; not stored. */
  onLogin: (session: AuthSession, password: string) => void | Promise<void>;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState(config?.username ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={onLogout}
        className="border-[var(--line)] bg-[var(--surface)]"
      >
        <LogOut className="size-4" />
        Log out · {session.username}
      </Button>
    );
  }

  if (!config) {
    return (
      <div className="max-w-sm rounded-lg border border-[var(--lamp)]/40 bg-[var(--surface)] px-3 py-2 text-left text-xs text-[var(--ink-muted)]">
        <p className="font-medium text-[var(--lamp)]">Edits locked</p>
        <p className="mt-1">
          Add GitHub secrets <code className="text-[var(--ink)]">VAULT_USERNAME</code>,{" "}
          <code className="text-[var(--ink)]">VAULT_PASSWORD</code>, and (for Export →
          GitHub) <code className="text-[var(--ink)]">BACKUP_PUSH_TOKEN</code>, then
          re-run the Actions workflow. Only that login can edit.
        </p>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setBusy(true);
    setError(null);
    try {
      const next = await verifyLogin(config, username, password);
      if (!next) {
        setError("Wrong login or password.");
        return;
      }
      await onLogin(next, password);
      setPassword("");
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-[var(--lamp)] bg-[var(--surface)] text-[var(--lamp)]"
        >
          <Lock className="size-4" />
          Log in to edit
        </Button>
      </DialogTrigger>
      <DialogContent className="border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Owner login</DialogTitle>
          <DialogDescription className="text-[var(--ink-muted)]">
            Only your GitHub-secret credentials unlock edits. Anyone else can
            view, not change.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => void submit(e)}>
          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--ink-muted)]">Login</span>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
              required
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="text-[var(--ink-muted)]">Password</span>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
              required
            />
          </label>
          {error && (
            <p className="text-sm text-red-300" role="alert">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="submit"
              disabled={busy}
              className="bg-[var(--lamp)] text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
            >
              <LogIn className="size-4" />
              {busy ? "Checking…" : "Log in"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
