"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

interface Props {
  onConnect: (username: string, password: string) => Promise<void>;
  connecting: boolean;
}

export function TaigaConnectForm({ onConnect, connecting }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    "h-8 w-32 rounded-md border border-hairline bg-canvas px-2 text-xs text-ink shadow-press placeholder:text-ink-muted";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await onConnect(username, password);
    } catch {
      setError("Check your Taiga credentials and try again.");
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col items-start gap-1.5">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Taiga username"
          required
          className={inputClass}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
          className={inputClass}
        />
        <Button type="submit" size="sm" disabled={connecting || !username || !password}>
          {connecting ? "Connecting…" : "Connect"}
        </Button>
      </div>
      {error && (
        <p className="text-xs text-[var(--color-danger)]">
          {error}
        </p>
      )}
    </form>
  );
}