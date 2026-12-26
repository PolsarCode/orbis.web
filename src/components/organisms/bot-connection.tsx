"use client";

import { Popconfirm } from "antd";
import { useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import { disconnectBot, disconnectCommunityTwitch, type OAuthProvider } from "@/lib/api";
import { oauthLabels, startOAuth } from "@/lib/oauth";
import { useReadOnly } from "@/lib/read-only";
import { requireToken } from "@/stores/auth-store";

const connectLabels: Record<OAuthProvider, string> = {
  discord: "Connect Discord",
  twitch: "Connect Twitch",
};

const disconnectNotes: Record<OAuthProvider, string> = {
  discord:
    "The bot leaves your server and stops counting messages there. The online count, Join button, feed and weekly charts stop too.",
  twitch:
    "The bot leaves your chat and stops counting messages there. The LIVE badge and Clips tab stop too.",
};

export function useBotConnection(communityId: number, onChanged: () => Promise<void>) {
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function connect(platform: OAuthProvider) {
    setPending(platform);
    setError(null);
    try {
      await startOAuth(platform, requireToken(), communityId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setPending(null);
    }
  }

  async function disconnect(platform: OAuthProvider) {
    setPending(platform);
    setError(null);
    try {
      if (platform === "twitch") await disconnectCommunityTwitch(requireToken(), communityId);
      else await disconnectBot(requireToken(), communityId, platform);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setPending(null);
    }
  }

  return { pending, error, connect, disconnect };
}

export function BotConnectionButton({
  platform,
  connected,
  pending,
  onConnect,
  onDisconnect,
}: {
  platform: OAuthProvider;
  connected: boolean;
  pending: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}) {
  const readOnly = useReadOnly();

  if (!connected) {
    return (
      <Molecule.ReadOnlyGate action="connect the bot">
        <Atom.Button size="small" loading={pending} onClick={onConnect}>
          {connectLabels[platform]}
        </Atom.Button>
      </Molecule.ReadOnlyGate>
    );
  }

  return (
    <Popconfirm
      title={`Disconnect ${oauthLabels[platform]}?`}
      description={
        <span className="block max-w-64">
          {disconnectNotes[platform]} Members keep the EXP they earned.
        </span>
      }
      okText="Disconnect"
      disabled={readOnly}
      onConfirm={onDisconnect}
    >
      <Atom.Button
        size="small"
        variant="secondary"
        aria-label={`Disconnect ${oauthLabels[platform]}`}
        loading={pending}
        disabled={readOnly}
      >
        Disconnect
      </Atom.Button>
    </Popconfirm>
  );
}
