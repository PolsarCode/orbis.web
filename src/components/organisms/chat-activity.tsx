"use client";

import { Segmented, Select } from "antd";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import {
  getChatYear,
  type ChatYear,
  type OAuthProvider,
  type PublicProfile,
} from "@/lib/api";
import { OAUTH_PROVIDERS, oauthLabels, startOAuth } from "@/lib/oauth";
import { requireToken } from "@/stores/auth-store";
import { DayTable, messageSeries } from "./bot-analytics";
import { LinkedAvatarPrompt } from "./oauth-connections";

type Filter = "all" | OAuthProvider;
type Day = ChatYear["days"][number];

const levels = [
  "bg-rail-item",
  "bg-[#1f8a8a]/30 dark:bg-[#3a9d9d]/30",
  "bg-[#1f8a8a]/55 dark:bg-[#3a9d9d]/55",
  "bg-[#1f8a8a]/80 dark:bg-[#3a9d9d]/80",
  "bg-[#1f8a8a] dark:bg-[#5cc4c4]",
];
const weekdays = ["", "Mon", "", "Wed", "", "Fri", ""];
const columns = "grid-cols-[1.75rem_repeat(53,minmax(11px,1fr))]";

function formatDay(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...options });
}

function countOf(day: Day, filter: Filter) {
  return filter === "all" ? day.discord + day.twitch : day[filter];
}

function levelsOf(counts: number[]) {
  const active = counts.filter((count) => count > 0).sort((a, b) => a - b);
  const steps = [0.25, 0.5, 0.75].map((part) => active[Math.floor(active.length * part)]);
  return (count: number) => (count === 0 ? 0 : 1 + steps.filter((step) => count >= step).length);
}

function monthLabels(days: Day[]) {
  const starts = days
    .filter((_, index) => index % 7 === 0)
    .map(({ date }, week) => ({ week, month: date.slice(0, 7), date }))
    .filter(({ month }, week, all) => week === 0 || all[week - 1].month !== month);
  return starts.filter(({ week }, index) => {
    const next = starts[index + 1]?.week ?? 53;
    return next - week >= 3;
  });
}

function YearGraph({ days, filter }: { days: Day[]; filter: Filter }) {
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<{ index: number; left: number; top: number } | null>(null);
  const counts = days.map((day) => countOf(day, filter));
  const levelOf = levelsOf(counts);
  const shown = active && days[active.index];

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);

  function show(index: number) {
    const cell = scroller.current?.querySelector(`[data-day="${index}"]`);
    if (!cell || !frame.current) return;
    const box = cell.getBoundingClientRect();
    const outer = frame.current.getBoundingClientRect();
    setActive({ index, left: box.left + box.width / 2 - outer.left, top: box.top - outer.top });
  }

  function point(event: PointerEvent<HTMLDivElement>) {
    const index = (event.target as HTMLElement).dataset.day;
    if (index === undefined) setActive(null);
    else show(Number(index));
  }

  function step(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") setActive(null);
    const change = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!change) return;
    event.preventDefault();
    const last = days.length - 1;
    const index = active ? Math.min(last, Math.max(0, active.index + change)) : last;
    scroller.current
      ?.querySelector(`[data-day="${index}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    show(index);
  }

  return (
    <div ref={frame} className="relative">
      <div
        ref={scroller}
        role="group"
        aria-label="Messages each day. Use the arrow keys to read each day."
        tabIndex={0}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onScroll={() => active && show(active.index)}
        onKeyDown={step}
        className="focus-ring overflow-x-auto pb-2"
      >
        <div aria-hidden className={`grid min-w-max gap-x-[3px] text-xs text-muted ${columns}`}>
          <span className="h-5" />
          {monthLabels(days).map(({ week, date }) => (
            <span
              key={date}
              style={{ gridColumnStart: week + 2, gridRowStart: 1 }}
              className="w-0 whitespace-nowrap"
            >
              {formatDay(date, { month: "short" })}
            </span>
          ))}
        </div>
        <div
          aria-hidden
          className={`grid min-w-max grid-flow-col grid-rows-7 gap-[3px] text-xs text-muted ${columns}`}
        >
          {weekdays.map((label, index) => (
            <span key={index} className="flex h-0 min-h-full items-center leading-none">
              {label}
            </span>
          ))}
          {days.map(({ date }, index) => (
            <span
              key={date}
              data-day={index}
              className={`aspect-square rounded-xs ${levels[levelOf(counts[index])]} ${
                active?.index === index ? "ring-2 ring-foreground ring-inset" : ""
              }`}
            />
          ))}
        </div>
      </div>
      {shown && active && (
        <div
          role="status"
          style={{
            top: active.top,
            ...(active.index < days.length / 2
              ? { left: Math.max(0, active.left - 12) }
              : { right: `max(0px, calc(100% - ${active.left + 12}px))` }),
          }}
          className="pointer-events-none absolute z-10 -mt-2 flex -translate-y-full flex-col gap-1.5 rounded-md border border-divider bg-background px-3 py-2 text-xs whitespace-nowrap shadow-lg"
        >
          <span className="text-muted">
            {formatDay(shown.date, {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          {OAUTH_PROVIDERS.filter((provider) => filter === "all" || filter === provider).map(
            (provider) => (
              <span key={provider} className="flex items-center gap-1.5">
                <strong className="tabular-nums">{shown[provider].toLocaleString()}</strong>
                <span className="text-muted">on {oauthLabels[provider]}</span>
              </span>
            ),
          )}
        </div>
      )}
      <div aria-hidden className="mt-2 flex items-center justify-end gap-1 text-xs text-muted">
        <span className="mr-1">Less</span>
        {levels.map((level) => (
          <span key={level} className={`h-3 w-3 rounded-xs ${level}`} />
        ))}
        <span className="ml-1">More</span>
      </div>
    </div>
  );
}

function ConnectAccounts({
  returnTo,
  providers,
  text,
}: {
  returnTo: string;
  providers: OAuthProvider[];
  text: string;
}) {
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function connect(provider: OAuthProvider) {
    setPending(provider);
    setError(null);
    try {
      await startOAuth(
        provider,
        requireToken(),
        undefined,
        undefined,
        "web",
        returnTo,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong.");
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-divider bg-surface p-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-56 text-sm text-muted">{text}</p>
        <div className="flex flex-wrap gap-2">
          {providers.map((provider) => (
            <Atom.Button
              key={provider}
              size="small"
              disabled={pending !== null}
              loading={pending === provider}
              onClick={() => connect(provider)}
            >
              Connect {oauthLabels[provider]}
            </Atom.Button>
          ))}
        </div>
      </div>
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
    </div>
  );
}

export function ChatActivityView({ profile, isSelf }: { profile: PublicProfile; isSelf: boolean }) {
  const communities = profile.chatCommunities;
  const [communityId, setCommunityId] = useState(communities[0].id);
  const [filter, setFilter] = useState<Filter>("all");
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ communityId: number; year: ChatYear | null } | null>(null);
  const [tableOpen, setTableOpen] = useState(false);
  const community = communities.find(({ id }) => id === communityId) ?? communities[0];
  const { userId } = profile;

  useEffect(() => {
    let ignore = false;
    getChatYear(requireToken(), communityId, userId)
      .then((year) => !ignore && setLoaded({ communityId, year }))
      .catch(() => !ignore && setLoaded({ communityId, year: null }));
    return () => {
      ignore = true;
    };
  }, [communityId, userId, attempt]);

  const year = loaded?.communityId === communityId ? loaded.year : undefined;
  const used = OAUTH_PROVIDERS.filter(
    (provider) =>
      year?.counting.includes(provider) || year?.days.some((day) => day[provider] > 0),
  );
  const platforms = used.length > 0 ? used : OAUTH_PROVIDERS;
  const shownFilter = platforms.length > 1 ? filter : platforms[0];
  const missing = platforms.filter((provider) => year?.connected?.includes(provider) === false);
  const names = missing.map((provider) => oauthLabels[provider]);
  const total = year?.days.reduce((sum, day) => sum + countOf(day, shownFilter), 0) ?? 0;
  const where = shownFilter === "all" ? "" : ` on ${oauthLabels[shownFilter]}`;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          aria-label="Community"
          className="h-10 w-full sm:w-64"
          value={communityId}
          onChange={setCommunityId}
          options={communities.map(({ id, name, iconUrl }) => ({
            value: id,
            label: (
              <span className="flex min-w-0 items-center gap-2">
                <Atom.Avatar size="xs" label={name} src={iconUrl} seed={id} />
                <span className="truncate">{name}</span>
              </span>
            ),
          }))}
        />
        {platforms.length > 1 && (
          <Segmented<Filter>
            aria-label="Where messages were sent"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              ...platforms.map((provider) => ({ value: provider, label: oauthLabels[provider] })),
            ]}
          />
        )}
      </div>
      {year === null ? (
        <Molecule.RetryAlert
          onRetry={() => {
            setLoaded(null);
            setAttempt((current) => current + 1);
          }}
        >
          Couldn’t load this chat activity.
        </Molecule.RetryAlert>
      ) : !year ? (
        <Atom.Loader />
      ) : (
        <>
          {missing.length > 0 && (
            <ConnectAccounts
              returnTo={`/users/${profile.username}?tab=activity`}
              providers={missing}
              text={
                missing.length === platforms.length
                  ? `Connect ${names.join(" or ")} to see your chat activity. Messages you already sent there since the bot joined are included.`
                  : `Connect ${names[0]} to add your ${names[0]} messages.`
              }
            />
          )}
          <div className="flex flex-col gap-5 rounded-lg border border-divider bg-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className="font-display text-xl font-bold">
                  {total.toLocaleString()} {total === 1 ? "message" : "messages"}
                  {where} in the last year
                </h3>
                <p className="text-xs text-muted">
                  Sent in {community.name}’s{" "}
                  {platforms
                    .map((provider) => (provider === "discord" ? "Discord server" : "Twitch chat"))
                    .join(" and ")}
                  .
                </p>
              </div>
              {total > 0 && (
                <Atom.Button size="small" variant="text" onClick={() => setTableOpen(true)}>
                  View as table
                </Atom.Button>
              )}
            </div>
            <YearGraph key={communityId} days={year.days} filter={shownFilter} />
            {isSelf && (
              <p className="text-xs text-muted">
                {!community.shown
                  ? `Only you can see your ${community.name} activity.`
                  : `${profile.isPublic ? "Members of" : "Your friends in"} ${community.name} can see this on your profile.`}{" "}
                <Link
                  href={`/communities/${community.id}/me?tab=privacy`}
                  className="focus-ring rounded-sm text-accent hover:underline"
                >
                  Change this
                </Link>
              </p>
            )}
          </div>
          <Molecule.Dialog open={tableOpen} onCancel={() => setTableOpen(false)} width={440} centered>
            <div className="flex flex-col gap-6">
              <Molecule.ModalHeader eyebrow="Activity" title="Messages each day" />
              <DayTable
                year
                title="Messages each day"
                days={year.days.filter((day) => countOf(day, shownFilter) > 0)}
                series={messageSeries.filter(
                  ({ key }) => shownFilter === "all" || key === shownFilter,
                )}
              />
            </div>
          </Molecule.Dialog>
        </>
      )}
      <LinkedAvatarPrompt />
    </section>
  );
}
