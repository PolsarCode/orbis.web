"use client";

import { useEffect, useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import { getCommands, type Community, type ListedCommand } from "@/lib/api";
import { oauthLabels } from "@/lib/oauth";
import { useAuthStore } from "@/stores/auth-store";
import { OAuthIcon } from "./oauth-buttons";

const platforms = ["twitch", "discord"] as const;

export function CommandListDialog({
  community,
  open,
  onClose,
}: {
  community: Community;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Molecule.Dialog open={open} onCancel={onClose} width={560}>
      <CommandList community={community} />
    </Molecule.Dialog>
  );
}

function CommandList({ community }: { community: Community }) {
  const [commands, setCommands] = useState<ListedCommand[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCommands(useAuthStore.getState().token, community.id)
      .then(setCommands)
      .catch((e) => setError(e instanceof Error ? e.message : "Something went wrong."));
  }, [community.id]);

  return (
    <div className="flex flex-col gap-5">
      <Molecule.ModalHeader
        eyebrow={community.name}
        title="Commands"
        description="Type ! before a command in chat, like !ping. On Discord, / works too."
      />
      {error ? (
        <Atom.ErrorMessage>{error}</Atom.ErrorMessage>
      ) : !commands ? (
        <div className="flex justify-center py-8">
          <Atom.Loader />
        </div>
      ) : commands.length === 0 ? (
        <p className="text-sm text-muted">This community has no bot commands right now.</p>
      ) : (
        <ul className="divide-y divide-divider border-y border-divider">
          {commands.map((command) => (
            <li
              key={command.name}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex min-w-0 flex-col">
                <span className="font-mono text-sm font-semibold">!{command.name}</span>
                <span className="text-xs text-muted">{command.description}</span>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                {platforms
                  .filter((platform) => command[platform])
                  .map((platform) => (
                    <span key={platform} className="inline-flex items-center gap-1.5">
                      <OAuthIcon provider={platform} />
                      {oauthLabels[platform]}
                    </span>
                  ))}
                <span>{command.modsOnly ? "Mods only" : "Everyone"}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
