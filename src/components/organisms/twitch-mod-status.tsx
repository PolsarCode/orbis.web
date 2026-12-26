"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { getTwitchModerator, type TwitchModerator } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

export function TwitchModStatus({
  communityId,
  login,
  onlyWhenMissing = false,
}: {
  communityId: number;
  login: string;
  onlyWhenMissing?: boolean;
}) {
  const [status, setStatus] = useState<TwitchModerator | null>(null);
  const isModerator = status?.isModerator ?? null;

  useEffect(() => {
    if (isModerator) return;
    let current = true;
    const check = () => {
      const { token } = useAuthStore.getState();
      if (!token) return;
      getTwitchModerator(token, communityId)
        .then((next) => {
          if (current) setStatus(next);
        })
        .catch(() => {});
    };
    check();
    window.addEventListener("focus", check);
    return () => {
      current = false;
      window.removeEventListener("focus", check);
    };
  }, [communityId, isModerator]);

  if (isModerator === null) return null;
  if (isModerator) {
    return onlyWhenMissing ? null : (
      <p className="text-xs text-muted">The Orbis bot is a mod in your chat.</p>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-col items-start gap-2 rounded-md border border-divider bg-background p-3 text-[13px]"
    >
      <p className="font-semibold">The Orbis bot isn’t a mod in your chat</p>
      <p className="text-xs text-muted">
        It still works, but Twitch lets mods send more messages, so replies and shoutouts are less
        likely to be held back.
        {status?.botLogin && (
          <>
            {" "}
            Add <strong className="text-foreground">{status.botLogin}</strong> as a moderator on
            Twitch, or type{" "}
            <code className="font-mono text-foreground">/mod {status.botLogin}</code> in your chat.
          </>
        )}
      </p>
      <a
        href={`https://dashboard.twitch.tv/u/${login}/community/roles`}
        target="_blank"
        rel="noopener noreferrer"
        className="focus-ring inline-flex items-center gap-1.5 rounded text-xs font-semibold text-accent hover:underline"
      >
        Open Twitch roles
        <ExternalLink size={12} aria-hidden />
      </a>
    </div>
  );
}
