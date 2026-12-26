"use client";

import { Switch } from "antd";
import { useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import type { Community, CommunityConnectionSetting } from "@/lib/api";
import { useCommunityStore } from "@/stores/community-store";

export function ConnectionSwitch({
  community,
  setting,
  label,
  description,
}: {
  community: Community;
  setting: CommunityConnectionSetting;
  label: string;
  description: string;
}) {
  const updateCommunity = useCommunityStore((state) => state.updateCommunity);
  const [on, setOn] = useState(community[setting] !== false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(value: boolean) {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateCommunity(community.id, { [setting]: value });
      setOn(updated[setting] !== false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Molecule.SettingsRow label={label} description={description}>
        <Molecule.ReadOnlyGate action="change this">
          <Switch checked={on} loading={saving} onChange={toggle} />
        </Molecule.ReadOnlyGate>
      </Molecule.SettingsRow>
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
    </div>
  );
}
