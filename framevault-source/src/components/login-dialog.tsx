"use client";

import { useState } from "react";
import { Lock, LogIn, LogOut, UserPlus } from "lucide-react";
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
import { createLocalAuthConfig, verifyLogin } from "@/lib/auth";

export function LoginControls({
  config,
  session,
  onLogin,
  onLogout,
  onConfigCreated,
}: {
  config: AuthConfig | null;
  session: AuthSession | null;
  onLogin: (session: AuthSession) => void;
  onLogout: () => void;
  onConfigCreated: (config: AuthConfig) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "create">(
    config ? "login" : "create",
  );
  const [username, setUsername] = useState(config?.username ?? "");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loggedIn = Boolean(session);

  if (loggedIn && session) {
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "create" || !config) {
        if (password.length < 6) {
          setError("Password must be at least 6 characters.");
          return;
        }
        if (password !== password2) {
          setError("Passwords do not match.");
          return;
        }
        if (!username.trim()) {
          setError("Enter a login name.");
          return;
        }
        const created = await createLocalAuthConfig(username, password);
        onConfigCreated(created);
        const next = await verifyLogin(created, username, password);
        if (next) onLogin(next);
        setPassword("");
        setPassword2("");
        setOpen(false);
        return;
      }

      const next = await verifyLogin(config, username, password);
      if (!next) {
        setError("Wrong login or password.");
        return;
      }
      onLogin(next);
      setPassword("");
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  const creating = mode === "create" || !config;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
        if (next) setMode(config ? "login" : "create");
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-[var(--lamp)] bg-[var(--surface)] text-[var(--lamp)]"
        >
          <Lock className="size-4" />
          {config ? "Log in to edit" : "Create login to edit"}
        </Button>
      </DialogTrigger>
      <DialogContent className="border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {creating ? "Create owner login" : "Owner login"}
          </DialogTitle>
          <DialogDescription className="text-[var(--ink-muted)]">
            {creating
              ? "Set a login and password for this device. Edits stay locked until you sign in."
              : "Enter your login to unlock edits on this device. Viewing stays public."}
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
              autoComplete={creating ? "new-password" : "current-password"}
              className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
              required
            />
          </label>
          {creating && (
            <label className="grid gap-1.5 text-sm">
              <span className="text-[var(--ink-muted)]">Confirm password</span>
              <Input
                type="password"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                autoComplete="new-password"
                className="border-[var(--line)] bg-[var(--vault-ink,#071014)]"
                required
              />
            </label>
          )}
          {error && (
            <p className="text-sm text-red-300" role="alert">
              {error}
            </p>
          )}
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              type="submit"
              disabled={busy}
              className="w-full bg-[var(--lamp)] text-[var(--lamp-ink)] hover:bg-[var(--lamp-hot)]"
            >
              {creating ? (
                <UserPlus className="size-4" />
              ) : (
                <LogIn className="size-4" />
              )}
              {busy ? "Please wait…" : creating ? "Create & unlock" : "Log in"}
            </Button>
            {config?.local && creating === false && (
              <p className="text-center text-xs text-[var(--ink-faint)]">
                Local login for this browser only
              </p>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
