"use client";

import { useCallback, useEffect, useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import {
  getBotChannels,
  getDiscordConnection,
  removeDiscordInvite,
  setDiscordInvite,
  type BotChannel,
  type Community,
  type DiscordConnection,
} from "@/lib/api";
import { requireToken } from "@/stores/auth-store";
import { BotConnectionButton, useBotConnection } from "./bot-connection";
import { ConnectionSwitch } from "./connection-switch";
import { DiscordChannelField } from "./discord-channel-field";
import { DiscordChannelSettings } from "./discord-channel-settings";
import { DiscordChartSettings } from "./discord-chart-settings";
import { OAuthConnectionRow } from "./oauth-buttons";

type Server = NonNullable<DiscordConnection["server"]>;

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function InviteSettings({
  community,
  server,
  channels,
}: {
  community: Community;
  server: Server;
  channels: BotChannel[] | null;
}) {
  const [channelId, setChannelId] = useState(server.inviteChannelId);
  const [broken, setBroken] = useState(
    server.inviteChannelId !== null && server.inviteUrl === null,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = channels?.find(({ id }) => id === channelId)?.name;

  async function save(next: string | null) {
    setPending(true);
    setError(null);
    try {
      if (next) await setDiscordInvite(requireToken(), community.id, next);
      else await removeDiscordInvite(requireToken(), community.id);
      setChannelId(next);
      setBroken(false);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }

  function status() {
    if (!channelId) return "Off";
    if (broken) return "Not working. Pick a channel again";
    return name ? `People join in #${name}` : "On";
  }

  return (
    <div className="flex flex-col gap-2">
      <DiscordChannelField
        label="Join button"
        status={status()}
        channels={channels}
        value={broken ? null : channelId}
        on={channelId !== null}
        pending={pending}
        onPick={save}
        onRemove={() => save(null)}
      />
      <p className="text-xs text-muted">
        Anyone who can see this community can join your server through this channel. If the invite is
        deleted in Discord, Orbis makes a new one. To stop people joining, turn this off first, then
        delete the invite in Discord.
      </p>
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
    </div>
  );
}

function serverStatus(server: Server | null) {
  if (!server) return "Not connected";
  const online = server.online === null ? "" : ` · ${server.online.toLocaleString()} online`;
  return `Connected to ${server.name ?? "your server"}${online}`;
}

export function DiscordSettings({
  community,
  enabled,
  onChanged,
}: {
  community: Community;
  enabled: boolean;
  onChanged: () => Promise<void>;
}) {
  const [connection, setConnection] = useState<DiscordConnection | null>(null);
  const [channels, setChannels] = useState<BotChannel[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    try {
      const loaded = await getDiscordConnection(requireToken(), community.id);
      setConnection(loaded);
      setVersion((current) => current + 1);
      setLoadError(null);
      setChannels(null);
      if (loaded.server && !loaded.server.needsPermissions) {
        setChannels(await getBotChannels(requireToken(), community.id));
      }
    } catch (e) {
      setLoadError(errorText(e));
    }
  }, [community.id]);

  useEffect(() => {
    const timer = setTimeout(load);
    return () => clearTimeout(timer);
  }, [load]);

  const { pending, error, connect, disconnect } = useBotConnection(community.id, async () => {
    await Promise.all([load(), onChanged()]);
  });

  const server = connection?.server ?? null;

  if (connection && !server && !enabled) return null;

  function hint() {
    if (!connection) return null;
    if (!server) {
      return "This adds the Orbis bot to your server. It counts how many messages each person sends, but never saves what they say. Members also start earning EXP, which you can change under Rewards. Let them know first.";
    }
    if (server.needsPermissions) {
      return "Orbis needs Manage Webhooks and Create Invite to post to your channels and add a Join button. Update its permissions to pick channels here.";
    }
    return null;
  }

  const note = hint();

  return (
    <>
      <Molecule.SettingsSection
        title="Discord"
        description="Connect the community’s Discord server once, then choose what shows on Orbis and what Orbis posts to your channels."
      >
        {!connection && !loadError && <Atom.Loader />}
        {loadError && <Molecule.RetryAlert onRetry={load}>{loadError}</Molecule.RetryAlert>}
        {connection && (
          <div className="flex flex-col gap-4">
            <OAuthConnectionRow provider="discord" title="Server" status={serverStatus(server)}>
              <BotConnectionButton
                platform="discord"
                connected={server !== null}
                pending={pending === "discord"}
                onConnect={() => connect("discord")}
                onDisconnect={() => disconnect("discord")}
              />
            </OAuthConnectionRow>
            {note && <p className="text-xs text-muted">{note}</p>}
            {server?.needsPermissions && (
              <div>
                <Molecule.ReadOnlyGate action="connect the bot">
                  <Atom.Button
                    size="small"
                    loading={pending === "discord"}
                    disabled={!enabled}
                    onClick={() => connect("discord")}
                  >
                    Update permissions
                  </Atom.Button>
                </Molecule.ReadOnlyGate>
              </div>
            )}
            {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
            {server && (
              <>
                <ConnectionSwitch
                  community={community}
                  setting="showDiscordOnline"
                  label="Online count"
                  description="Show how many people are online in the server."
                />
                <InviteSettings
                  key={version}
                  community={community}
                  server={server}
                  channels={channels}
                />
              </>
            )}
          </div>
        )}
      </Molecule.SettingsSection>
      {connection && (
        <>
          <DiscordChannelSettings
            key={`feed-${version}`}
            community={community}
            channels={channels}
            hasServer={server !== null}
          />
          <DiscordChartSettings
            key={`charts-${version}`}
            community={community}
            channels={channels}
            hasServer={server !== null}
          />
        </>
      )}
    </>
  );
}
