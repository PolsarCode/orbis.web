"use client";

import { InputNumber, Select } from "antd";
import { useState, type FormEvent } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import {
  saveShoutout,
  type CommunityBot,
  type Shoutout,
  type ShoutoutAudience,
} from "@/lib/api";
import { requireToken } from "@/stores/auth-store";

const MESSAGE_MAX = 400;
const MAX_COOLDOWN_HOURS = 168;
const MAX_SKIPPED = 100;

const audiences: { value: ShoutoutAudience; label: string }[] = [
  { value: "everyone", label: "Everyone who chats" },
  { value: "affiliate", label: "Affiliates and partners" },
  { value: "partner", label: "Partners only" },
];

function username(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^(https?:\/\/)?(www\.)?twitch\.tv\//, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
}

export function ShoutoutDialog({
  communityId,
  bot,
  open,
  onClose,
  onSaved,
}: {
  communityId: number;
  bot: CommunityBot;
  open: boolean;
  onClose: () => void;
  onSaved: (bot: CommunityBot) => void;
}) {
  return (
    <Molecule.Dialog open={open} onCancel={onClose} width={560}>
      <ShoutoutForm communityId={communityId} bot={bot} onClose={onClose} onSaved={onSaved} />
    </Molecule.Dialog>
  );
}

function ShoutoutForm({
  communityId,
  bot,
  onClose,
  onSaved,
}: {
  communityId: number;
  bot: CommunityBot;
  onClose: () => void;
  onSaved: (bot: CommunityBot) => void;
}) {
  const [settings, setSettings] = useState<Shoutout>(bot.shoutout);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const values = {
    name: "NinjaMilo",
    link: "https://twitch.tv/ninjamilo",
    game: "Stardew Valley",
    channel: bot.twitch?.name ?? "yourchannel",
  };
  const message = settings.message.trim();

  function change(changes: Partial<Shoutout>) {
    setSettings((current) => ({ ...current, ...changes }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onSaved(await saveShoutout(requireToken(), communityId, { ...settings, message }));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <Molecule.ModalHeader
        eyebrow="Twitch command"
        title="Shoutout"
        description="When someone chats while you’re live, the bot posts this message for them. You and your mods never get one."
      />
      <div className="flex flex-col gap-3">
        <Molecule.MessageEditor
          value={settings.message}
          values={values}
          maxLength={MESSAGE_MAX}
          placeholder="Big shoutout to {name}! Catch their stream at {link}"
          hint="Variables are filled in when the shoutout is posted. {game} is what they last streamed."
          onChange={(next) => change({ message: next })}
        />
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-muted uppercase">Preview</span>
          <p className="min-h-11 rounded-md border border-divider bg-background p-3 text-[13px] [overflow-wrap:anywhere]">
            {Molecule.fillMessage(message, values)}
          </p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Who gets one</span>
          <Select<ShoutoutAudience>
            aria-label="Who gets one"
            value={settings.audience}
            options={audiences}
            onChange={(audience) => change({ audience })}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Cooldown per person</span>
          <InputNumber<number>
            aria-label="Cooldown in hours"
            className="w-full"
            min={1}
            max={MAX_COOLDOWN_HOURS}
            precision={0}
            suffix={settings.cooldownHours === 1 ? "hour" : "hours"}
            value={settings.cooldownHours}
            onChange={(cooldownHours) => {
              if (cooldownHours !== null) change({ cooldownHours });
            }}
          />
        </label>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">People to skip</span>
        <Select<string[]>
          mode="tags"
          aria-label="People to skip"
          placeholder="Twitch usernames, like nightbot"
          open={false}
          suffix={null}
          tokenSeparators={[",", " "]}
          maxCount={MAX_SKIPPED}
          value={settings.skip}
          onChange={(names) =>
            change({ skip: [...new Set(names.map(username).filter(Boolean))] })
          }
        />
      </label>
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
      <div className="flex justify-end gap-2">
        <Atom.Button type="button" size="small" variant="secondary" onClick={onClose}>
          Cancel
        </Atom.Button>
        <Molecule.ReadOnlyGate action="change shoutouts">
          <Atom.Button type="submit" size="small" loading={saving} disabled={!message}>
            Save
          </Atom.Button>
        </Molecule.ReadOnlyGate>
      </div>
    </form>
  );
}
