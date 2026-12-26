"use client";

import { Select } from "antd";
import * as Atom from "@atom";
import type { BotChannel } from "@/lib/api";
import { useReadOnly } from "@/lib/read-only";

export function DiscordChannelField({
  label,
  status,
  channels,
  value,
  on,
  pending,
  disabled = false,
  onPick,
  onRemove,
}: {
  label: string;
  status: string;
  channels: BotChannel[] | null;
  value: string | null;
  on: boolean;
  pending: boolean;
  disabled?: boolean;
  onPick: (channelId: string) => void;
  onRemove: () => void;
}) {
  const readOnly = useReadOnly();
  const known = channels?.some(({ id }) => id === value) ? value : null;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className={`flex min-w-0 flex-col ${disabled ? "opacity-50" : ""}`}>
        <span className="text-sm font-semibold">{label}</span>
        <span className="truncate text-xs text-muted">{status}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {channels && (
          <Select<string>
            aria-label={label}
            showSearch={{ optionFilterProp: "label" }}
            className="min-w-0 flex-1 sm:w-52 sm:flex-none"
            placeholder="Pick a channel"
            notFoundContent="No channels"
            value={known}
            loading={pending}
            disabled={disabled || pending || readOnly}
            options={channels.map(({ id, name }) => ({ value: id, label: `#${name}` }))}
            onChange={onPick}
          />
        )}
        {on && (
          <Atom.Button
            size="small"
            variant="secondary"
            aria-label={`Turn off ${label}`}
            disabled={pending || readOnly}
            onClick={onRemove}
          >
            Turn off
          </Atom.Button>
        )}
      </div>
    </div>
  );
}
