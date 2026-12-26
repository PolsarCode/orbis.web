"use client";

import { useCallback, useEffect, useState } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import { getExpLeaderboard, type Community, type ExpMember } from "@/lib/api";
import { displayName } from "@/lib/display-name";
import { oauthLabels } from "@/lib/oauth";
import { requireToken, useAuthStore } from "@/stores/auth-store";

export function useExpMembers(fetchPage: typeof getExpLeaderboard, communityId: number) {
  const [members, setMembers] = useState<ExpMember[] | null>(null);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (page: number) => {
      setLoading(true);
      setFailed(false);
      try {
        const loaded = await fetchPage(requireToken(), communityId, page);
        setMembers((current) =>
          page === 1
            ? loaded.items
            : [
                ...(current ?? []),
                ...loaded.items.filter(({ key }) => !current?.some((member) => member.key === key)),
              ],
        );
        setNextPage(loaded.nextPage);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    },
    [fetchPage, communityId],
  );

  useEffect(() => {
    let ignore = false;
    fetchPage(requireToken(), communityId, 1)
      .then((loaded) => {
        if (ignore) return;
        setMembers(loaded.items);
        setNextPage(loaded.nextPage);
      })
      .catch(() => {
        if (!ignore) setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, [fetchPage, communityId]);

  return { members, nextPage, failed, loading, load };
}

export function ExpMemberRows({ members }: { members: ExpMember[] }) {
  const myId = useAuthStore((state) => state.profile?.userId);

  return (
    <ol className="flex flex-col gap-4">
      {members.map(({ key, name, platform, exp, user }, index) => {
        const label = user ? displayName(user) : name;
        return (
          <li key={key} className="flex items-center gap-3">
            <span className="min-w-5 shrink-0 text-center font-display text-lg font-bold text-muted">
              {index + 1}
            </span>
            <Atom.Avatar label={label} src={user?.avatarUrl} seed={user?.id ?? key} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold">
                {user ? (
                  <Molecule.UserLink username={user.username}>{label}</Molecule.UserLink>
                ) : (
                  label
                )}
                {user && user.id === myId && " (you)"}
              </span>
              <span className="truncate text-xs text-muted">
                {exp.toLocaleString()} EXP
                {platform && ` · ${oauthLabels[platform]}`}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function ExpLeaderboard({ community }: { community: Community }) {
  const { members, nextPage, failed, loading, load } = useExpMembers(
    getExpLeaderboard,
    community.id,
  );

  return (
    <section className="flex flex-col gap-6 rounded-lg border border-divider bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-1.5">
        <h3 className="font-display text-xl font-bold">Most EXP</h3>
        <p className="text-xs text-muted">
          Earned by chatting in {community.name}’s Discord and Twitch.{" "}
          <Atom.TextLink href="/settings?tab=connections">Connect your accounts</Atom.TextLink> to
          show up with your Orbis profile.
        </p>
      </div>
      {!members && !failed && <Atom.Loader />}
      {members?.length === 0 && <p className="text-sm text-muted">Nobody has earned EXP yet.</p>}
      {members && members.length > 0 && <ExpMemberRows members={members} />}
      {failed && (
        <Molecule.RetryAlert onRetry={() => load(members ? (nextPage ?? 1) : 1)}>
          Couldn’t load the leaderboard.
        </Molecule.RetryAlert>
      )}
      {nextPage && !failed && (
        <Atom.Button variant="secondary" loading={loading} onClick={() => load(nextPage)}>
          Show more
        </Atom.Button>
      )}
    </section>
  );
}
