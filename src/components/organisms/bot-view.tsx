"use client";

import { InputNumber, Select, Switch } from "antd";
import { ChartColumn, Hash, Plus, Settings, Sparkles, Terminal, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import * as Template from "@template";
import {
  getBotChannels,
  getCommunityBot,
  getExpMembers,
  getOAuthProviders,
  saveBotExp,
  type BotChannel,
  type Community,
  type CommunityBot,
  type ExpRule,
  type OAuthProvider,
} from "@/lib/api";
import { oauthColors } from "@/lib/oauth";
import { useReadOnly } from "@/lib/read-only";
import { useTabScroller } from "@/lib/use-tab-scroller";
import { useSignOutRedirect } from "@/lib/use-sign-out-redirect";
import { requireToken, useAuthStore } from "@/stores/auth-store";
import { useCommunityStore } from "@/stores/community-store";
import { BotAnalytics } from "./bot-analytics";
import { CommandSettings } from "./command-settings";
import { DiscordSettings } from "./discord-settings";
import { ExpMemberRows, useExpMembers } from "./exp-leaderboard";
import { OAuthIcon } from "./oauth-buttons";
import { PageTour } from "./onboarding";
import { PanelHeading, SidePanel } from "./side-panel";
import { TwitchSettings } from "./twitch-settings";

const MAX_AMOUNT = 1000;
const TOP_MEMBERS = 5;

const waits = [1, 5, 10, 30].map((minutes) => ({
  value: minutes,
  label: minutes === 1 ? "1 minute" : `${minutes} minutes`,
}));
const waitOptions = [...waits, { value: 60, label: "1 hour" }];

const botTabs = [
  { value: "analytics", label: "Analytics", icon: <ChartColumn size={16} /> },
  { value: "rewards", label: "Rewards", icon: <Sparkles size={16} /> },
  { value: "commands", label: "Commands", icon: <Terminal size={16} /> },
  { value: "settings", label: "Settings", icon: <Settings size={16} /> },
] as const;

type BotTab = (typeof botTabs)[number]["value"];

function botHref(communityId: number, tab: BotTab) {
  return `/bot?community=${communityId}${tab === "analytics" ? "" : `&tab=${tab}`}`;
}

function BotTabs({
  communityId,
  tab,
  picker,
}: {
  communityId: number;
  tab: BotTab;
  picker: ReactNode;
}) {
  const [tabsRef, tabsFade] = useTabScroller<HTMLDivElement>(tab);

  return (
    <nav
      aria-label="Bot sections"
      className="flex shrink-0 items-end gap-6 border-b border-divider px-4 max-sm:flex-wrap max-sm:gap-y-0 sm:px-8"
    >
      <div
        ref={tabsRef}
        style={tabsFade}
        className="-mb-px flex min-w-0 items-end gap-6 overflow-x-auto overflow-y-hidden [scrollbar-width:none]"
      >
        {botTabs.map(({ value, label, icon }) => (
          <Atom.TabLink
            key={value}
            href={botHref(communityId, value)}
            active={tab === value}
            data-tour={`bot-${value}-tab`}
            className="whitespace-nowrap"
          >
            {icon}
            {label}
          </Atom.TabLink>
        ))}
      </div>
      <div className="ml-auto flex shrink-0 items-center self-center max-sm:order-first max-sm:ml-0 max-sm:w-full max-sm:pt-3">
        {picker}
      </div>
    </nav>
  );
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function ruleKey({ platform, channelId }: ExpRule) {
  return `${platform}:${channelId}`;
}

function ruleTitle({ platform, channelId, channelName }: ExpRule) {
  if (channelId) return channelName ?? "Unknown channel";
  return platform === "discord" ? "Discord messages" : "Twitch chat";
}

function CommunityPicker({
  communities,
  selected,
  onSelect,
}: {
  communities: Community[];
  selected: Community;
  onSelect: (communityId: number) => void;
}) {
  return (
    <Select
      aria-label="Community"
      size="small"
      className="w-full sm:w-52"
      value={selected.id}
      onChange={onSelect}
      options={communities.map((community) => ({
        value: community.id,
        label: (
          <span className="flex min-w-0 items-center gap-2">
            <Atom.Avatar
              label={community.name}
              src={community.iconUrl}
              seed={community.id}
              size="xs"
            />
            <span className="truncate">{community.name}</span>
          </span>
        ),
      }))}
    />
  );
}

function ConnectionSettings({
  community,
  bot,
  onChanged,
}: {
  community: Community;
  bot: CommunityBot;
  onChanged: () => Promise<void>;
}) {
  const [providers, setProviders] = useState<OAuthProvider[] | null>(null);

  useEffect(() => {
    let ignore = false;
    getOAuthProviders()
      .catch(() => [])
      .then((loaded) => {
        if (!ignore) setProviders(loaded);
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (!providers) return <Atom.Loader />;

  return (
    <>
      <DiscordSettings
        community={community}
        enabled={providers.includes("discord")}
        onChanged={onChanged}
      />
      <TwitchSettings
        community={community}
        bot={bot}
        enabled={providers.includes("twitch")}
        onChanged={onChanged}
      />
    </>
  );
}

function ChannelPicker({
  communityId,
  used,
  onPick,
  onClose,
}: {
  communityId: number;
  used: Set<string>;
  onPick: (channel: BotChannel) => void;
  onClose: () => void;
}) {
  const [channels, setChannels] = useState<BotChannel[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    getBotChannels(requireToken(), communityId)
      .then((loaded) => {
        if (!ignore) setChannels(loaded);
      })
      .catch((e) => {
        if (!ignore) setError(errorText(e));
      });
    return () => {
      ignore = true;
    };
  }, [communityId]);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex items-center gap-2">
        <Select<string>
          aria-label="Discord channel"
          autoFocus
          showSearch={{ optionFilterProp: "label" }}
          className="min-w-0 flex-1 sm:max-w-64"
          placeholder="Pick a channel"
          loading={!channels && !error}
          disabled={!channels}
          notFoundContent="No other channels"
          options={channels
            ?.filter(({ id }) => !used.has(id))
            .map(({ id, name }) => ({ value: id, label: `#${name}` }))}
          onChange={(id) => {
            const channel = channels?.find((option) => option.id === id);
            if (channel) onPick(channel);
          }}
        />
        <Atom.Button variant="text" onClick={onClose}>
          Cancel
        </Atom.Button>
      </div>
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
    </div>
  );
}

const rowGrid =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-x-3 gap-y-3 sm:grid-cols-[minmax(0,1fr)_116px_136px_84px] sm:items-center sm:gap-x-6";

function ExpRow({
  rule,
  subtitle,
  disabled,
  onChange,
  onRemove,
}: {
  rule: ExpRule;
  subtitle: string;
  disabled: boolean;
  onChange: (changes: Partial<ExpRule>) => void;
  onRemove?: () => void;
}) {
  const title = ruleTitle(rule);
  const removeButton = onRemove && (
    <button
      type="button"
      aria-label={`Remove the custom amount for ${title}`}
      disabled={disabled}
      onClick={onRemove}
      className="icon-button"
    >
      <Trash2 size={16} />
    </button>
  );

  return (
    <li className={`${rowGrid} py-4`}>
      <div className="col-span-3 flex min-w-0 items-center gap-3 sm:col-span-1">
        <span
          aria-hidden
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            rule.channelId ? "bg-rail-item" : `text-white ${oauthColors[rule.platform]}`
          }`}
        >
          {rule.channelId ? <Hash size={16} /> : <OAuthIcon provider={rule.platform} />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{title}</span>
          <span className="truncate text-xs text-muted">{subtitle}</span>
        </div>
        <span className="sm:hidden">{removeButton}</span>
      </div>
      <label className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs text-muted sm:sr-only">EXP per message</span>
        <InputNumber<number>
          aria-label={`EXP per message for ${title}`}
          className="w-full"
          min={1}
          max={MAX_AMOUNT}
          precision={0}
          controls={false}
          suffix="EXP"
          disabled={disabled}
          value={rule.amount}
          onChange={(amount) => {
            if (amount !== null) onChange({ amount });
          }}
        />
      </label>
      <label className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs text-muted sm:sr-only">Counts once every</span>
        <Select<number>
          aria-label={`How often ${title} counts`}
          className="w-full"
          disabled={disabled}
          value={rule.waitMinutes}
          options={waitOptions}
          onChange={(waitMinutes) => onChange({ waitMinutes })}
        />
      </label>
      <div className="flex h-8 items-center justify-end gap-2">
        <span className="hidden sm:block">{removeButton}</span>
        <Switch
          aria-label={`Give EXP for ${title}`}
          disabled={disabled}
          checked={rule.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />
      </div>
    </li>
  );
}

function ExpSettings({
  communityId,
  bot,
  onSaved,
}: {
  communityId: number;
  bot: CommunityBot;
  onSaved: (bot: CommunityBot) => void;
}) {
  const [enabled, setEnabled] = useState(bot.expEnabled);
  const [rules, setRules] = useState(bot.rules);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const readOnly = useReadOnly();
  const connected = Boolean(bot.discord || bot.twitch);
  const changed =
    enabled !== bot.expEnabled || JSON.stringify(rules) !== JSON.stringify(bot.rules);

  function edit(next: ExpRule[]) {
    setRules(next);
    setNotice(null);
  }

  function subtitle({ platform, channelId }: ExpRule) {
    if (channelId) return "Custom amount for this channel";
    return platform === "discord" ? "Every channel the bot can see" : (bot.twitch?.name ?? "");
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const saved = await saveBotExp(requireToken(), communityId, { enabled, rules });
      setEnabled(saved.expEnabled);
      setRules(saved.rules);
      onSaved(saved);
      setNotice("Saved.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="flex flex-col gap-5 rounded-lg border border-divider bg-surface p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h3 className="font-display text-xl font-bold">EXP</h3>
          <p className="text-xs text-muted">
            Members earn EXP for chatting. You choose how much, and how often a message counts.
          </p>
        </div>
        <Switch
          aria-label="Give EXP"
          disabled={!connected || readOnly}
          checked={connected && enabled}
          onChange={(value) => {
            setEnabled(value);
            setNotice(null);
          }}
        />
      </div>
      {connected ? (
        <>
          <div>
            <div
              aria-hidden
              className={`${rowGrid} hidden border-b border-divider pb-2 text-xs font-semibold text-muted sm:grid`}
            >
              <span>Where</span>
              <span>EXP per message</span>
              <span>Counts once every</span>
            </div>
            <ul className="divide-y divide-divider border-t border-divider sm:border-t-0">
              {rules.map((rule) => (
                <ExpRow
                  key={ruleKey(rule)}
                  rule={rule}
                  subtitle={subtitle(rule)}
                  disabled={readOnly || saving}
                  onChange={(changes) =>
                    edit(
                      rules.map((current) =>
                        ruleKey(current) === ruleKey(rule) ? { ...current, ...changes } : current,
                      ),
                    )
                  }
                  onRemove={
                    rule.channelId
                      ? () => edit(rules.filter((current) => ruleKey(current) !== ruleKey(rule)))
                      : undefined
                  }
                />
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            {adding ? (
              <ChannelPicker
                communityId={communityId}
                used={new Set(rules.map(({ channelId }) => channelId))}
                onPick={({ id, name }) => {
                  edit([
                    ...rules,
                    {
                      platform: "discord",
                      channelId: id,
                      channelName: name,
                      amount: rules.find(({ platform }) => platform === "discord")?.amount ?? 5,
                      waitMinutes: 1,
                      enabled: true,
                    },
                  ]);
                  setAdding(false);
                }}
                onClose={() => setAdding(false)}
              />
            ) : (
              bot.discord && (
                <Atom.Button
                  variant="secondary"
                  icon={<Plus size={14} />}
                  disabled={readOnly || saving}
                  onClick={() => setAdding(true)}
                >
                  Add custom amount
                </Atom.Button>
              )
            )}
            <div className="ml-auto flex items-center gap-3">
              {notice && (
                <span role="status" className="text-xs text-muted">
                  {notice}
                </span>
              )}
              <Molecule.ReadOnlyGate action="change EXP">
                <Atom.Button loading={saving} disabled={!changed} onClick={save}>
                  Save
                </Atom.Button>
              </Molecule.ReadOnlyGate>
            </div>
          </div>
        </>
      ) : (
        <p className="rounded-lg border border-dashed border-divider px-4 py-8 text-center text-sm text-muted">
          Connect Discord or Twitch first, then choose how much EXP members earn.
        </p>
      )}
      {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
    </section>
  );
}

function TopMembers({ communityId }: { communityId: number }) {
  const [open, setOpen] = useState(false);
  const { members, nextPage, failed, loading, load } = useExpMembers(getExpMembers, communityId);

  return (
    <SidePanel label="Top members">
      <PanelHeading title="Top members" label="Top members" />
      {!members && failed && (
        <Molecule.RetryAlert onRetry={() => load(1)}>
          Couldn’t load the top members.
        </Molecule.RetryAlert>
      )}
      {!members && !failed && <Atom.Loader />}
      {members?.length === 0 && <p className="text-sm text-muted">Nobody has earned EXP yet.</p>}
      {members && members.length > 0 && <ExpMemberRows members={members.slice(0, TOP_MEMBERS)} />}
      {members && members.length > TOP_MEMBERS && (
        <Atom.Button variant="secondary" onClick={() => setOpen(true)}>
          See all
        </Atom.Button>
      )}
      <Molecule.Dialog open={open} onCancel={() => setOpen(false)} width={440} centered>
        <div className="flex flex-col gap-6">
          <Molecule.ModalHeader eyebrow="EXP" title="Top members" />
          <div className="max-h-[60dvh] overflow-y-auto">
            <ExpMemberRows members={members ?? []} />
          </div>
          {failed && <Atom.ErrorMessage>Couldn’t load more members.</Atom.ErrorMessage>}
          {nextPage && (
            <Atom.Button variant="secondary" loading={loading} onClick={() => load(nextPage)}>
              Show more
            </Atom.Button>
          )}
        </div>
      </Molecule.Dialog>
    </SidePanel>
  );
}

function CommunityBotSettings({ community, tab }: { community: Community; tab: BotTab }) {
  const [bot, setBot] = useState<CommunityBot | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function commandToggled(name: string, platform: OAuthProvider, enabled: boolean) {
    setBot(
      (current) =>
        current && {
          ...current,
          commands: current.commands.map((command) =>
            command.name === name ? { ...command, [platform]: enabled } : command,
          ),
        },
    );
  }

  const load = useCallback(async () => {
    try {
      setBot(await getCommunityBot(requireToken(), community.id));
      setVersion((current) => current + 1);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [community.id]);

  useEffect(() => {
    let ignore = false;
    getCommunityBot(requireToken(), community.id)
      .then((loaded) => {
        if (!ignore) setBot(loaded);
      })
      .catch((e) => {
        if (!ignore) setError(errorText(e));
      });
    return () => {
      ignore = true;
    };
  }, [community.id]);

  return (
    <div className="flex min-h-0 flex-1">
      <Template.PageColumn>
        <div className="flex flex-col gap-6">
          {!bot && !error && <Atom.Loader />}
          {!bot && error && <Molecule.RetryAlert onRetry={load}>{error}</Molecule.RetryAlert>}
          {bot && (
            <>
              <PageTour name="bot" />
              {tab === "analytics" && (
                <BotAnalytics
                  communityId={community.id}
                  bot={bot}
                  settingsHref={botHref(community.id, "settings")}
                />
              )}
              <div hidden={tab !== "rewards"}>
                <ExpSettings key={version} communityId={community.id} bot={bot} onSaved={setBot} />
              </div>
              {tab === "commands" && (
                <CommandSettings
                  communityId={community.id}
                  bot={bot}
                  onToggled={commandToggled}
                  onSaved={setBot}
                />
              )}
              {tab === "settings" && (
                <>
                  <ConnectionSettings community={community} bot={bot} onChanged={load} />
                  {community.role === "owner" && (
                    <p className="text-sm text-muted">
                      Choose which admins can use this page in{" "}
                      <Atom.TextLink href={`/communities/${community.id}/settings?tab=admins`}>
                        community settings
                      </Atom.TextLink>
                      .
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </Template.PageColumn>
      <TopMembers communityId={community.id} />
    </div>
  );
}

export function BotView() {
  const router = useRouter();
  const params = useSearchParams();
  useSignOutRedirect();
  const communities = useCommunityStore((state) => state.communities);
  const loaded = useCommunityStore((state) => state.loaded);
  const failed = useCommunityStore((state) => state.failed);
  const fetchCommunities = useCommunityStore((state) => state.fetchCommunities);
  const allowed = communities.filter(({ canUseBot }) => canUseBot);
  const noAccess = loaded && allowed.length === 0;

  useEffect(() => {
    if (!useAuthStore.getState().token) router.replace("/login");
    else if (noAccess) router.replace("/");
  }, [noAccess, router]);

  const tab = botTabs.find(({ value }) => value === params.get("tab"))?.value ?? "analytics";
  const requested = Number(params.get("community"));
  const selected = allowed.find(({ id }) => id === requested) ?? allowed[0];

  if (!selected) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-4">
        {failed && !loaded ? (
          <Molecule.ConnectionError onRetry={fetchCommunities} />
        ) : (
          <Atom.Loader />
        )}
      </div>
    );
  }

  return (
    <>
      <Template.PageHeader>
        <Atom.Heading>Bot</Atom.Heading>
      </Template.PageHeader>
      <BotTabs
        communityId={selected.id}
        tab={tab}
        picker={
          <CommunityPicker
            communities={allowed}
            selected={selected}
            onSelect={(id) => router.replace(botHref(id, tab), { scroll: false })}
          />
        }
      />
      <CommunityBotSettings key={selected.id} community={selected} tab={tab} />
    </>
  );
}
