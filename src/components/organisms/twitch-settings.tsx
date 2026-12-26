"use client";

import * as Atom from "@atom";
import * as Molecule from "@molecule";
import type { Community, CommunityBot } from "@/lib/api";
import { useCommunityStore } from "@/stores/community-store";
import { BotConnectionButton, useBotConnection } from "./bot-connection";
import { ConnectionSwitch } from "./connection-switch";
import { OAuthConnectionRow } from "./oauth-buttons";
import { TwitchModStatus } from "./twitch-mod-status";

export function TwitchSettings({
  community,
  bot,
  enabled,
  onChanged,
}: {
  community: Community;
  bot: CommunityBot;
  enabled: boolean;
  onChanged: () => Promise<void>;
}) {
  const fetchCommunities = useCommunityStore((state) => state.fetchCommunities);
  const { pending, error, connect, disconnect } = useBotConnection(community.id, async () => {
    await Promise.all([fetchCommunities(), onChanged()]);
  });
  const login = bot.twitch?.name ?? community.twitchLogin ?? null;

  if (!login && !enabled) return null;

  return (
    <Molecule.SettingsSection
      title="Twitch"
      description="Connect the community’s Twitch channel once, then choose what shows on Orbis."
    >
      <OAuthConnectionRow
        provider="twitch"
        title="Channel"
        status={login ? `Connected to twitch.tv/${login}` : "Not connected"}
      >
        <BotConnectionButton
          platform="twitch"
          connected={login !== null}
          pending={pending === "twitch"}
          onConnect={() => connect("twitch")}
          onDisconnect={() => disconnect("twitch")}
        />
      </OAuthConnectionRow>
      {bot.twitch?.name && (
        <TwitchModStatus communityId={community.id} login={bot.twitch.name} />
      )}
      {!login && (
        <p className="text-xs text-muted">
          This adds the Orbis bot to your chat. It counts how many messages each person sends, but
          never saves what they say. Members also start earning EXP, which you can change under
          Rewards. Let them know first.
        </p>
      )}
      {login && !bot.twitch && enabled && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-xs text-muted">
            The Orbis bot isn’t in your chat, so messages aren’t counted and nobody earns EXP there.
            It never saves what people say. Let your members know before you add it.
          </p>
          <Molecule.ReadOnlyGate action="connect the bot">
            <Atom.Button
              size="small"
              loading={pending === "twitch"}
              onClick={() => connect("twitch")}
            >
              Add the bot
            </Atom.Button>
          </Molecule.ReadOnlyGate>
        </div>
      )}
      {login && (
        <div className="flex flex-col gap-4">
          <ConnectionSwitch
            community={community}
            setting="showTwitchLive"
            label="Live status"
            description="Show a LIVE badge while the channel is streaming, and a countdown to the next scheduled stream."
          />
          <ConnectionSwitch
            community={community}
            setting="showTwitchClips"
            label="Clips tab"
            description="Show the channel’s most-watched Twitch clips in a Clips tab."
          />
        </div>
      )}
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
    </Molecule.SettingsSection>
  );
}
