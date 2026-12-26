"use client";

import { Switch } from "antd";
import { useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import { toggleBotCommand, type CommunityBot, type OAuthProvider } from "@/lib/api";
import { oauthLabels } from "@/lib/oauth";
import { requireToken } from "@/stores/auth-store";
import { ShoutoutDialog } from "./shoutout-dialog";
import { TwitchModStatus } from "./twitch-mod-status";

const platforms: OAuthProvider[] = ["twitch", "discord"];

export function CommandSettings({
  communityId,
  bot,
  onToggled,
  onSaved,
}: {
  communityId: number;
  bot: CommunityBot;
  onToggled: (name: string, platform: OAuthProvider, enabled: boolean) => void;
  onSaved: (bot: CommunityBot) => void;
}) {
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  if (!bot.discord && !bot.twitch) {
    return (
      <p className="rounded-lg border border-dashed border-divider px-4 py-8 text-center text-sm text-muted">
        Connect Discord or Twitch first, then choose which commands the bot answers.
      </p>
    );
  }

  async function toggle(name: string, platform: OAuthProvider, enabled: boolean) {
    const key = `${name}:${platform}`;
    setSaving((current) => new Set(current).add(key));
    setError(null);
    try {
      await toggleBotCommand(requireToken(), communityId, name, platform, enabled);
      onToggled(name, platform, enabled);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setSaving((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  }

  return (
    <Molecule.SettingsSection
      title="Commands"
      description="Choose what the bot does in chat. People type ! before a command’s name, like !ping. On Discord, / works too."
    >
      {bot.twitch?.name && (
        <TwitchModStatus communityId={communityId} login={bot.twitch.name} onlyWhenMissing />
      )}
      <table aria-label="Bot commands" className="w-full text-sm">
        <thead>
          <tr className="border-b border-divider text-left text-xs text-muted">
            <th className="py-2 font-semibold">Name</th>
            {platforms.map((platform) => (
              <th key={platform} className="w-20 py-2 text-right font-semibold sm:w-28">
                {oauthLabels[platform]}
              </th>
            ))}
            <th className="w-16 py-2 sm:w-24">
              <span className="sr-only">Edit</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {bot.commands.map((command) => (
            <tr key={command.name}>
              <td className="py-3">
                <span className="flex flex-col">
                  <span className="font-semibold">{command.name}</span>
                  <span className="text-xs text-muted">{command.description}</span>
                </span>
              </td>
              {platforms.map((platform) => (
                <td key={platform} className="py-3 text-right">
                  {command[platform] !== null && (
                    <Molecule.ReadOnlyGate action="change commands">
                      <Switch
                        aria-label={`${command.name} on ${oauthLabels[platform]}`}
                        checked={bot[platform] !== null && command[platform]}
                        disabled={!bot[platform]}
                        loading={saving.has(`${command.name}:${platform}`)}
                        onChange={(enabled) => toggle(command.name, platform, enabled)}
                      />
                    </Molecule.ReadOnlyGate>
                  )}
                </td>
              ))}
              <td className="py-3 text-right">
                {command.name === "shoutout" && (
                  <Atom.Button
                    size="small"
                    variant="secondary"
                    aria-label="Edit shoutout"
                    onClick={() => setEditing(true)}
                  >
                    Edit
                  </Atom.Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
      <ShoutoutDialog
        communityId={communityId}
        bot={bot}
        open={editing}
        onClose={() => setEditing(false)}
        onSaved={onSaved}
      />
    </Molecule.SettingsSection>
  );
}
