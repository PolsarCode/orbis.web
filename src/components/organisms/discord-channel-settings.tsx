"use client";

import { Switch } from "antd";
import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import {
  disconnectDiscordChannel,
  getDiscordChannel,
  pickDiscordChannel,
  updateDiscordChannel,
  type BotChannel,
  type Community,
  type DiscordChannelSettings as Settings,
} from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useCommunityStore } from "@/stores/community-store";
import { DiscordChannelField } from "./discord-channel-field";

type WebhookChannel = {
  guildId: string;
  guildName: string | null;
  channelId: string;
  lostAt: string | null;
};

type WebhookRequests<T, S> = {
  load: (token: string, communityId: number) => Promise<T | null>;
  pick: (token: string, communityId: number, channelId: string) => Promise<T | null>;
  update: (token: string, communityId: number, settings: S) => Promise<T | null>;
  disconnect: (token: string, communityId: number) => Promise<void>;
};

type SendOption<K extends string> = { key: K; label: string; description?: string };

export function useDiscordWebhook<T extends WebhookChannel, S>(
  communityId: number,
  requests: WebhookRequests<T, S>,
) {
  const [channel, setChannel] = useState<T | null | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { token } = useAuthStore.getState();
    if (!token) return;
    requests
      .load(token, communityId)
      .then(setChannel)
      .catch((e: Error) => {
        setChannel(null);
        setError(e.message);
      });
  }, [communityId, requests]);

  async function pick(channelId: string) {
    const { token } = useAuthStore.getState();
    if (!token) return;
    setPending(true);
    setError(null);
    try {
      setChannel(await requests.pick(token, communityId, channelId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  async function disconnect() {
    const { token } = useAuthStore.getState();
    if (!token) return;
    setPending(true);
    setError(null);
    try {
      await requests.disconnect(token, communityId);
      setChannel(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  async function save(key: string, settings: S) {
    const { token } = useAuthStore.getState();
    if (!token || !channel) return false;
    setSaving(key);
    setError(null);
    try {
      setChannel(await requests.update(token, communityId, settings));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setSaving(null);
    }
  }

  return { channel, pending, saving, error, pick, disconnect, save };
}

export function DiscordWebhookConnection({
  title,
  channel,
  channels,
  pending,
  paused = false,
  pausedStatus,
  onPick,
  onDisconnect,
}: {
  title: string;
  channel: WebhookChannel | null | undefined;
  channels: BotChannel[] | null;
  pending: boolean;
  paused?: boolean;
  pausedStatus?: string;
  onPick: (channelId: string) => void;
  onDisconnect: () => void;
}) {
  const lost = Boolean(channel?.lostAt);
  const name = channels?.find(({ id }) => id === channel?.channelId)?.name;

  function status() {
    if (channel === undefined) return "Checking…";
    if (paused && pausedStatus) return pausedStatus;
    if (!channel) return "Off";
    if (channel.lostAt) return "Disconnected in Discord";
    return name
      ? `Posting to #${name}`
      : `Posting to a channel in ${channel.guildName ?? "your Discord server"}`;
  }

  return (
    <>
      <DiscordChannelField
        label={title}
        status={status()}
        channels={channels}
        value={lost ? null : (channel?.channelId ?? null)}
        on={Boolean(channel)}
        pending={pending}
        disabled={paused || channel === undefined}
        onPick={onPick}
        onRemove={onDisconnect}
      />
      {channel && !lost && !paused && (
        <a
          href={`https://discord.com/channels/${channel.guildId}/${channel.channelId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-ring flex w-fit items-center gap-1.5 rounded-sm text-[13px] font-semibold text-accent hover:underline"
        >
          Open in Discord
          <ExternalLink size={14} aria-hidden />
        </a>
      )}
      {lost && !paused && (
        <p className="text-xs text-muted">
          The Orbis webhook was removed from that channel in Discord, so nothing is being sent. Pick
          a channel again to keep posting.
        </p>
      )}
    </>
  );
}

function DiscordSendSwitches<K extends string>({
  options,
  values,
  saving,
  disabled,
  dimmed = false,
  onToggle,
}: {
  options: SendOption<K>[];
  values: Record<K, boolean>;
  saving: string | null;
  disabled: boolean;
  dimmed?: boolean;
  onToggle: (key: K, value: boolean) => void;
}) {
  return (
    <div className={`flex flex-col gap-4 ${dimmed ? "opacity-50" : ""}`}>
      <span className="text-xs font-semibold text-muted uppercase">Send to Discord</span>
      {options.map(({ key, label, description }) => (
        <Molecule.SettingsRow key={key} label={label} description={description}>
          <Molecule.ReadOnlyGate action="change what’s sent">
            <Switch
              checked={Boolean(values[key])}
              loading={saving === key}
              disabled={disabled}
              onChange={(value) => onToggle(key, value)}
            />
          </Molecule.ReadOnlyGate>
        </Molecule.SettingsRow>
      ))}
    </div>
  );
}

const sendOptions: SendOption<keyof Settings>[] = [
  { key: "sendPosts", label: "Feed posts" },
  {
    key: "sendLibrary",
    label: "Library updates",
    description:
      "Only from members who share their library updates here, and never private or 18+ titles.",
  },
];

const requests = {
  load: getDiscordChannel,
  pick: pickDiscordChannel,
  update: updateDiscordChannel,
  disconnect: disconnectDiscordChannel,
};

export function DiscordChannelSettings({
  community,
  channels,
  hasServer,
}: {
  community: Community;
  channels: BotChannel[] | null;
  hasServer: boolean;
}) {
  const { channel, pending, saving, error, pick, disconnect, save } = useDiscordWebhook(
    community.id,
    requests,
  );
  const isPublic = useCommunityStore(
    (state) =>
      state.communities.find(({ id }) => id === community.id)?.isPublic ?? community.isPublic,
  );

  if (!channel && !hasServer) return null;

  return (
    <Molecule.SettingsSection
      title="Discord feed"
      description="Send what’s new in this community to a channel in your Discord server. Each message shows the author’s name and picture, with a link to the post on Orbis."
    >
      <DiscordWebhookConnection
        title="Feed channel"
        channel={channel}
        channels={channels}
        pending={pending}
        paused={!isPublic}
        pausedStatus={
          channel ? "Paused while the community is private" : "Only for public communities"
        }
        onPick={pick}
        onDisconnect={disconnect}
      />
      {channel && (
        <DiscordSendSwitches
          options={sendOptions}
          values={channel}
          saving={saving}
          disabled={Boolean(channel.lostAt) || !isPublic}
          dimmed={!isPublic}
          onToggle={(key, value) => save(key, { [key]: value })}
        />
      )}
      {!isPublic && (
        <p className="text-xs text-muted">
          {channel
            ? "Nothing is sent while the community is private. Make it public under General to start again, or turn it off."
            : "Discord channels are only for public communities. To use one, make the community public under General."}
        </p>
      )}
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
    </Molecule.SettingsSection>
  );
}
