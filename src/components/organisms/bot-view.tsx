"use client";

import { Checkbox, InputNumber, Popconfirm, Select, Switch } from "antd";
import { ChartColumn, Hash, Plus, Settings, Sparkles, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import * as Atom from "@atom";
import * as Molecule from "@molecule";
import * as Template from "@template";
import {
  disconnectBot,
  getBotAdmins,
  getBotChannels,
  getCommunityBot,
  getExpMembers,
  saveBotExp,
  setBotAccess,
  type BotAdmin,
  type BotChannel,
  type Community,
  type CommunityBot,
  type ExpMember,
  type ExpRule,
  type OAuthProvider,
} from "@/lib/api";
import { displayName } from "@/lib/display-name";
import { OAUTH_PROVIDERS, oauthColors, oauthLabels, startOAuth } from "@/lib/oauth";
import { useReadOnly } from "@/lib/read-only";
import { useTabScroller } from "@/lib/use-tab-scroller";
import { useSignOutRedirect } from "@/lib/use-sign-out-redirect";
import { requireToken, useAuthStore } from "@/stores/auth-store";
import { useCommunityStore } from "@/stores/community-store";
import { BotAnalytics } from "./bot-analytics";
import { OAuthConnectionRow, OAuthIcon } from "./oauth-buttons";
import { PageTour } from "./onboarding";
import { PanelHeading, SidePanel } from "./side-panel";

const MAX_AMOUNT = 1000;
const TOP_MEMBERS = 5;

const waits = [1, 5, 10, 30].map((minutes) => ({
  value: minutes,
  label: minutes === 1 ? "1 minute" : `${minutes} minutes`,
}));
const waitOptions = [...waits, { value: 60, label: "1 hour" }];

const connectLabels: Record<OAuthProvider, string> = {
  discord: "Add to server",
  twitch: "Connect channel",
};

const botTabs = [
  { value: "analytics", label: "Analytics", icon: <ChartColumn size={16} /> },
  { value: "exp", label: "EXP", icon: <Sparkles size={16} /> },
  { value: "settings", label: "Settings", icon: <Settings size={16} /> },
] as const;

type BotTab = (typeof botTabs)[number]["value"];

function botHref(communityId: number, tab: BotTab) {
  return `/bot?community=${communityId}${tab === "analytics" ? "" : `&tab=${tab}`}`;
}

function BotTabs({ communityId, tab }: { communityId: number; tab: BotTab }) {
  const [tabsRef, tabsFade] = useTabScroller<HTMLElement>(tab);

  return (
    <nav
      ref={tabsRef}
      style={tabsFade}
      aria-label="Bot sections"
      className="flex shrink-0 items-end gap-6 overflow-x-auto border-b border-divider px-4 sm:px-8"
    >
      {botTabs.map(({ value, label, icon }) => (
        <Atom.TabLink
          key={value}
          href={botHref(communityId, value)}
          active={tab === value}
          data-tour={`bot-${value}-tab`}
          className="-mb-px"
        >
          {icon}
          {label}
        </Atom.TabLink>
      ))}
    </nav>
  );
}

const disconnectNotes: Record<OAuthProvider, string> = {
  discord: "The bot leaves your server and stops counting messages there.",
  twitch: "The bot leaves your chat and stops counting messages there.",
};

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
      className="h-12 w-full sm:w-64"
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
              size="sm"
            />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-semibold">{community.name}</span>
              <span className="truncate text-xs text-muted">
                {community.role === "owner" ? "You’re the owner" : "You’re an admin"}
              </span>
            </span>
          </span>
        ),
      }))}
    />
  );
}

function BotConnections({
  communityId,
  bot,
  onChanged,
}: {
  communityId: number;
  bot: CommunityBot;
  onChanged: () => Promise<void>;
}) {
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const readOnly = useReadOnly();

  async function connect(platform: OAuthProvider) {
    setPending(platform);
    setError(null);
    try {
      await startOAuth(platform, requireToken(), communityId, "bot");
    } catch (e) {
      setError(errorText(e));
      setPending(null);
    }
  }

  async function disconnect(platform: OAuthProvider) {
    setPending(platform);
    setError(null);
    try {
      await disconnectBot(requireToken(), communityId, platform);
      await onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <Molecule.SettingsSection
        title="Connections"
        description="Each community can connect one Discord server and one Twitch channel. Once connected, Orbis counts how many messages each person sends, but never saves what they say. Let your members know first."
      >
        {OAUTH_PROVIDERS.map((platform) => {
          const connection = bot[platform];
          return (
            <OAuthConnectionRow
              key={platform}
              provider={platform}
              title={oauthLabels[platform]}
              status={
                connection
                  ? `Connected to ${connection.name ?? oauthLabels[platform]}`
                  : "Not connected"
              }
            >
              {connection ? (
                <Popconfirm
                  title={`Disconnect ${oauthLabels[platform]}?`}
                  description={
                    <span className="block max-w-64">
                      {disconnectNotes[platform]} Members keep the EXP they earned.
                    </span>
                  }
                  okText="Disconnect"
                  disabled={readOnly}
                  onConfirm={() => disconnect(platform)}
                >
                  <Atom.Button
                    size="small"
                    variant="secondary"
                    aria-label={`Disconnect ${oauthLabels[platform]}`}
                    loading={pending === platform}
                    disabled={readOnly}
                  >
                    Disconnect
                  </Atom.Button>
                </Popconfirm>
              ) : (
                <Molecule.ReadOnlyGate action="connect the bot">
                  <Atom.Button
                    size="small"
                    loading={pending === platform}
                    onClick={() => connect(platform)}
                  >
                    {connectLabels[platform]}
                  </Atom.Button>
                </Molecule.ReadOnlyGate>
              )}
            </OAuthConnectionRow>
          );
        })}
        {error && <Atom.ErrorMessage>{error}</Atom.ErrorMessage>}
      </Molecule.SettingsSection>
    </div>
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

function AccessSettings({ communityId }: { communityId: number }) {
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
  }, [communityId]);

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
        title="Access"
        description="By default, only you can see this page. Check the admins who can use it too. They can change everything here except this list."
      >
        {!admins && !error && <Atom.Loader />}
        {admins?.length === 0 && (
          <p className="text-sm text-muted">
            This community has no other admins. Make someone an admin from the{" "}
            <Atom.TextLink href={`/communities/${communityId}`}>member list</Atom.TextLink> first.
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

function MemberRows({ members }: { members: ExpMember[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {members.map(({ key, name, platform, exp, user }, index) => {
        const label = user ? displayName(user) : name;
        const content: ReactNode = (
          <>
            <span className="w-5 shrink-0 text-center font-display text-lg font-bold text-muted">
              {index + 1}
            </span>
            <Atom.Avatar label={label} src={user?.avatarUrl} seed={user?.id ?? key} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold">{label}</span>
              <span className="truncate text-xs text-muted">
                {exp.toLocaleString()} EXP
                {platform && ` · ${oauthLabels[platform]}`}
              </span>
            </span>
          </>
        );
        return (
          <li key={key} className="flex items-center gap-3">
            {content}
          </li>
        );
      })}
    </ol>
  );
}

function TopMembers({ communityId }: { communityId: number }) {
  const [members, setMembers] = useState<ExpMember[] | null>(null);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(
    async (page: number) => {
      setLoading(true);
      setFailed(false);
      try {
        const loaded = await getExpMembers(requireToken(), communityId, page);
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
    [communityId],
  );

  useEffect(() => {
    let ignore = false;
    getExpMembers(requireToken(), communityId, 1)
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
  }, [communityId]);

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
      {members && members.length > 0 && <MemberRows members={members.slice(0, TOP_MEMBERS)} />}
      {members && members.length > TOP_MEMBERS && (
        <Atom.Button variant="secondary" onClick={() => setOpen(true)}>
          See all
        </Atom.Button>
      )}
      <Molecule.Dialog open={open} onCancel={() => setOpen(false)} width={440} centered>
        <div className="flex flex-col gap-6">
          <Molecule.ModalHeader eyebrow="EXP" title="Top members" />
          <div className="max-h-[60dvh] overflow-y-auto">
            <MemberRows members={members ?? []} />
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

function CommunityBotSettings({
  community,
  tab,
  picker,
}: {
  community: Community;
  tab: BotTab;
  picker: ReactNode;
}) {
  const [bot, setBot] = useState<CommunityBot | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);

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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Molecule.PageIntro
              title="Bot"
              description="Bring Orbis to your community’s Discord and Twitch."
            />
            {picker}
          </div>
          {!bot && !error && <Atom.Loader />}
          {!bot && error && <Molecule.RetryAlert onRetry={load}>{error}</Molecule.RetryAlert>}
          {bot && (
            <>
              <PageTour name="bot" />
              {tab === "analytics" && (
                <BotAnalytics
                  communityId={community.id}
                  bot={bot}
                  expHref={botHref(community.id, "exp")}
                  settingsHref={botHref(community.id, "settings")}
                />
              )}
              <div hidden={tab !== "exp"}>
                <ExpSettings key={version} communityId={community.id} bot={bot} onSaved={setBot} />
              </div>
              {tab === "settings" && (
                <>
                  <BotConnections communityId={community.id} bot={bot} onChanged={load} />
                  {community.role === "owner" && <AccessSettings communityId={community.id} />}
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
      <BotTabs communityId={selected.id} tab={tab} />
      <CommunityBotSettings
        key={selected.id}
        community={selected}
        tab={tab}
        picker={
          <CommunityPicker
            communities={allowed}
            selected={selected}
            onSelect={(id) => router.replace(botHref(id, tab), { scroll: false })}
          />
        }
      />
    </>
  );
}
