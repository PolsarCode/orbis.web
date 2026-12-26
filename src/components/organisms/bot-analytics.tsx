"use client";

import { Select } from "antd";
import { useEffect, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import { getChatActivity, type ChatActivity, type ChatDay, type CommunityBot } from "@/lib/api";
import { oauthLabels } from "@/lib/oauth";
import { requireToken } from "@/stores/auth-store";

const ranges = [7, 30, 90].map((days) => ({ value: days, label: `Last ${days} days` }));
const AXIS_LABELS = 4;

type Series = {
  key: "discord" | "twitch" | "members";
  label: string;
  color: string;
};

const messageSeries: Series[] = [
  { key: "discord", label: oauthLabels.discord, color: "bg-[#2f6fd6] dark:bg-[#4a83e0]" },
  { key: "twitch", label: oauthLabels.twitch, color: "bg-[#b23b26] dark:bg-[#dd6247]" },
];
const memberSeries: Series[] = [
  { key: "members", label: "Active members", color: "bg-[#1f8a8a] dark:bg-[#3a9d9d]" },
];

function dayLabel(date: string, weekday = false) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...(weekday ? { weekday: "short" } : {}),
  });
}

function axisMax(highest: number) {
  if (highest <= 2) return 2;
  const size = 10 ** Math.floor(Math.log10(highest));
  return [1, 2, 4, 6, 8, 10].map((step) => step * size).find((max) => max >= highest && max > 1)!;
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-1 rounded-lg border border-divider bg-surface p-4 sm:p-5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate text-2xl font-semibold sm:text-3xl">
        {value.toLocaleString("en-US", { notation: value >= 10_000 ? "compact" : "standard" })}
      </dd>
    </div>
  );
}

function DayTable({ title, days, series }: { title: string; days: ChatDay[]; series: Series[] }) {
  return (
    <div className="max-h-[60dvh] overflow-y-auto">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr className="border-b border-divider text-left text-xs text-muted">
            <th className="py-2 font-semibold">Day</th>
            {series.map(({ key, label }) => (
              <th key={key} className="py-2 text-right font-semibold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {days.toReversed().map((day) => (
            <tr key={day.date}>
              <td className="py-2">{dayLabel(day.date, true)}</td>
              {series.map(({ key }) => (
                <td key={key} className="py-2 text-right">
                  {day[key].toLocaleString()}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DayChart({
  title,
  description,
  days,
  series,
}: {
  title: string;
  description: string;
  days: ChatDay[];
  series: Series[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const [tableOpen, setTableOpen] = useState(false);
  const total = (day: ChatDay) => series.reduce((sum, { key }) => sum + day[key], 0);
  const max = axisMax(Math.max(...days.map(total)));
  const labelEvery = Math.ceil(days.length / AXIS_LABELS);
  const shown = active === null ? null : days[active];

  function point(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * days.length);
    setActive(Math.min(days.length - 1, Math.max(0, index)));
  }

  function step(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") setActive(null);
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const change = event.key === "ArrowRight" ? 1 : -1;
    setActive((current) =>
      Math.min(days.length - 1, Math.max(0, (current ?? days.length) + change)),
    );
  }

  return (
    <section className="flex flex-col gap-5 rounded-lg border border-divider bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h3 className="font-display text-xl font-bold">{title}</h3>
          <p className="text-xs text-muted">{description}</p>
        </div>
        <Atom.Button size="small" variant="text" onClick={() => setTableOpen(true)}>
          View as table
        </Atom.Button>
      </div>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-4 text-xs text-muted">
          {series.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-1.5">
              <span aria-hidden className={`h-2.5 w-2.5 rounded-xs ${color}`} />
              {label}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-3">
        <div
          aria-hidden
          className="flex h-44 min-w-6 shrink-0 flex-col justify-between text-right text-xs leading-none text-muted tabular-nums"
        >
          {[max, max / 2, 0].map((tick) => (
            <span key={tick} className="-my-1.5">
              {tick.toLocaleString("en-US", { notation: max >= 10_000 ? "compact" : "standard" })}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="group"
            aria-label={`${title}. Use the left and right arrow keys to read each day.`}
            tabIndex={0}
            onPointerMove={point}
            onPointerDown={point}
            onPointerLeave={() => setActive(null)}
            onBlur={() => setActive(null)}
            onKeyDown={step}
            className="focus-ring relative h-44"
          >
            <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
              {[0, 1, 2].map((line) => (
                <span key={line} className="h-px bg-divider" />
              ))}
            </div>
            <div aria-hidden className="absolute inset-0 flex items-end">
              {days.map((day, index) => {
                const visible = series.filter(({ key }) => day[key] > 0);
                return (
                  <div
                    key={day.date}
                    className={`flex h-full min-w-0 flex-1 items-end justify-center ${
                      days.length > 30 ? "px-px sm:px-0.5" : "px-0.5"
                    } ${index === active ? "bg-rail-item/60" : ""}`}
                  >
                    <div
                      style={{ height: `${(total(day) / max) * 100}%` }}
                      className="flex w-full max-w-6 flex-col-reverse gap-0.5"
                    >
                      {visible.map(({ key, color }, position) => (
                        <span
                          key={key}
                          style={{ flexGrow: day[key] }}
                          className={`min-h-0.5 basis-0 ${color} ${
                            position === visible.length - 1 ? "rounded-t-sm" : ""
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {shown && active !== null && (
              <div
                role="status"
                style={
                  active < days.length / 2
                    ? { left: `${((active + 1) / days.length) * 100}%` }
                    : { right: `${((days.length - active) / days.length) * 100}%` }
                }
                className="pointer-events-none absolute top-0 z-10 mx-2 flex flex-col gap-1.5 rounded-md border border-divider bg-background px-3 py-2 text-xs whitespace-nowrap shadow-lg"
              >
                <span className="text-muted">{dayLabel(shown.date, true)}</span>
                {series.map(({ key, label, color }) => (
                  <span key={key} className="flex items-center gap-2">
                    <span aria-hidden className={`h-0.5 w-3 ${color}`} />
                    <strong className="tabular-nums">{shown[key].toLocaleString()}</strong>
                    <span className="text-muted">{label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div aria-hidden className="mt-2 flex h-4 text-xs text-muted">
            {days.map(({ date }, index) => (
              <span key={date} className="relative min-w-0 flex-1">
                {(days.length - 1 - index) % labelEvery === 0 && index > 0 && (
                  <span
                    className={`absolute whitespace-nowrap ${
                      index === days.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"
                    }`}
                  >
                    {dayLabel(date)}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
      <Molecule.Dialog open={tableOpen} onCancel={() => setTableOpen(false)} width={440} centered>
        <div className="flex flex-col gap-6">
          <Molecule.ModalHeader eyebrow="Analytics" title={title} />
          <DayTable title={title} days={days} series={series} />
        </div>
      </Molecule.Dialog>
    </section>
  );
}

function EmptyAnalytics({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-divider px-4 py-12 text-center">
      <p className="max-w-sm text-sm text-muted">{children}</p>
      {action}
    </div>
  );
}

export function BotAnalytics({
  communityId,
  bot,
  expHref,
  settingsHref,
}: {
  communityId: number;
  bot: CommunityBot;
  expHref: string;
  settingsHref: string;
}) {
  const [range, setRange] = useState(30);
  const [attempt, setAttempt] = useState(0);
  const [activity, setActivity] = useState<ChatActivity | null>(null);
  const [loadedRange, setLoadedRange] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const connected = Boolean(bot.discord || bot.twitch);

  useEffect(() => {
    let ignore = false;
    getChatActivity(requireToken(), communityId, range)
      .then((loaded) => {
        if (ignore) return;
        setActivity(loaded);
        setLoadedRange(range);
        setFailed(false);
      })
      .catch(() => {
        if (!ignore) setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, [communityId, range, attempt]);

  function content() {
    if (!activity) return !failed && <Atom.Loader />;
    if (activity.messages === 0 && !connected) {
      return (
        <EmptyAnalytics
          action={<Atom.ButtonLink href={settingsHref}>Connect the bot</Atom.ButtonLink>}
        >
          Connect your Discord server or Twitch channel to see how active your chat is.
        </EmptyAnalytics>
      );
    }
    if (activity.messages === 0) {
      return (
        <EmptyAnalytics>
          No messages in this period yet. New ones show up here a few seconds after they’re sent.
        </EmptyAnalytics>
      );
    }
    const series = messageSeries.filter(
      ({ key }) =>
        (key !== "members" && bot[key]) || activity.days.some((day) => day[key] > 0),
    );
    return (
      <div
        aria-busy={loadedRange !== range}
        className={`flex flex-col gap-6 transition-opacity ${
          loadedRange !== range && !failed ? "opacity-60" : ""
        }`}
      >
        <dl className="grid grid-cols-3 gap-3 sm:gap-4">
          <StatTile label="Messages" value={activity.messages} />
          <StatTile label="Active members" value={activity.members} />
          <StatTile label="EXP earned" value={activity.exp} />
        </dl>
        <DayChart
          title="Messages"
          description={
            series.length === 1
              ? `Sent each day on ${series[0].label}.`
              : "Sent each day on Discord and Twitch."
          }
          days={activity.days}
          series={series}
        />
        <DayChart
          title="Active members"
          description="People who sent at least one message that day."
          days={activity.days}
          series={memberSeries}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select<number>
          aria-label="Period"
          className="w-40"
          value={range}
          options={ranges}
          onChange={setRange}
        />
        {activity && activity.messages > 0 && !(connected && bot.expEnabled) && (
          <p className="text-xs text-muted">
            {connected ? "EXP is off, so new messages aren’t counted." : "The bot isn’t connected."}
          </p>
        )}
      </div>
      {failed && (
        <Molecule.RetryAlert onRetry={() => setAttempt((current) => current + 1)}>
          Couldn’t load the analytics.
        </Molecule.RetryAlert>
      )}
      {content()}
    </div>
  );
}
