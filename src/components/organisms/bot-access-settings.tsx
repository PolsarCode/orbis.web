"use client";

import { Checkbox } from "antd";
import { useEffect, useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import { getBotAdmins, setBotAccess, type BotAdmin } from "@/lib/api";
import { displayName } from "@/lib/display-name";
import { useReadOnly } from "@/lib/read-only";
import { requireToken } from "@/stores/auth-store";

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function BotAccessSettings({
  communityId,
  version,
}: {
  communityId: number;
  version: number;
}) {
  const [admins, setAdmins] = useState<BotAdmin[] | null>(null);
  const [saving, setSaving] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const readOnly = useReadOnly();

  useEffect(() => {
    let ignore = false;
    getBotAdmins(requireToken(), communityId)
      .then((loaded) => {
        if (!ignore) setAdmins(loaded);
      })
      .catch((e) => {
        if (!ignore) setError(errorText(e));
      });
    return () => {
      ignore = true;
    };
  }, [communityId, version]);

  async function toggle(id: number, allowed: boolean) {
    setSaving((current) => new Set(current).add(id));
    setError(null);
    try {
      await setBotAccess(requireToken(), communityId, id, allowed);
      setAdmins(
        (current) =>
          current?.map((admin) => (admin.id === id ? { ...admin, allowed } : admin)) ?? null,
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  return (
    <div>
      <Molecule.SettingsSection
        title="Bot access"
        aside="Owner only"
        description="By default, only you can use the Bot page. Check the admins who can use it too. That includes connecting Discord and Twitch and choosing what gets posted."
      >
        {!admins && !error && <Atom.Loader />}
        {admins?.length === 0 && (
          <p className="text-sm text-muted">
            This community has no other admins. Make someone an admin above first.
          </p>
        )}
        {admins && admins.length > 0 && (
          <ul className="flex flex-col gap-4">
            {admins.map((admin) => (
              <li key={admin.id}>
                <label className="flex cursor-pointer items-center gap-3">
                  <Atom.Avatar
                    label={displayName(admin)}
                    src={admin.avatarUrl}
                    seed={admin.id}
                    size="sm"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold">{displayName(admin)}</span>
                    <span className="truncate text-xs text-muted">@{admin.username}</span>
                  </span>
                  <Checkbox
                    aria-label={`Let ${displayName(admin)} use the bot page`}
                    checked={admin.allowed}
                    disabled={readOnly || saving.has(admin.id)}
                    onChange={(event) => toggle(admin.id, event.target.checked)}
                  />
                </label>
              </li>
            ))}
          </ul>
        )}
        {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
      </Molecule.SettingsSection>
    </div>
  );
}
