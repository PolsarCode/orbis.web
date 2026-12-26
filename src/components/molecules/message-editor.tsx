"use client";

import { Input, Tooltip } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { useRef, type ReactNode } from "react";

export function fillMessage(message: string, values: Record<string, string>) {
  return message.replace(/\{(\w+)\}/g, (match, name: string) => values[name.toLowerCase()] ?? match);
}

export function MessageEditor({
  value,
  values,
  maxLength,
  placeholder,
  disabled = false,
  hint,
  onChange,
}: {
  value: string;
  values: Record<string, string>;
  maxLength: number;
  placeholder: string;
  disabled?: boolean;
  hint: ReactNode;
  onChange: (value: string) => void;
}) {
  const textArea = useRef<TextAreaRef>(null);
  const caret = useRef<[number, number] | null>(null);

  function insertVariable(token: string) {
    const element = textArea.current?.resizableTextArea?.textArea;
    const [start, end] = caret.current ?? [value.length, value.length];
    const position = start + token.length;
    onChange((value.slice(0, start) + token + value.slice(end)).slice(0, maxLength));
    caret.current = [position, position];
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(position, position);
    });
  }

  return (
    <>
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Message</span>
        <Input.TextArea
          ref={textArea}
          name="message"
          maxLength={maxLength}
          showCount
          autoSize={{ minRows: 2, maxRows: 6 }}
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onSelect={(event) => {
            const { selectionStart, selectionEnd } = event.currentTarget;
            caret.current = [selectionStart, selectionEnd];
          }}
        />
      </label>
      <div className="flex flex-col gap-2 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-1.5">
          <span>Insert:</span>
          {Object.entries(values).map(([name, example]) => (
            <Tooltip key={name} title={example}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => insertVariable(`{${name}}`)}
                className="focus-ring cursor-pointer rounded-full border border-divider bg-background px-2 py-0.5 font-mono text-foreground transition-colors hover:bg-rail-item disabled:cursor-not-allowed disabled:opacity-50"
              >
                {`{${name}}`}
              </button>
            </Tooltip>
          ))}
        </div>
        <p>{hint}</p>
      </div>
    </>
  );
}
