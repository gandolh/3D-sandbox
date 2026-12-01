import { type ReactNode, useEffect, useRef, useState } from "react";

export const PanelTitle = ({ children }: { children: ReactNode }) => (
  <div className="px-3 pt-3 pb-2 font-mono text-[9.5px] tracking-[0.13em] text-subtle uppercase">{children}</div>
);

export function Field({
  label,
  value,
  unit,
  onCommit,
  step = 0.01,
  disabled = false,
}: {
  label: string;
  value: number;
  unit?: string | undefined;
  onCommit?: ((next: number) => void) | undefined;
  step?: number | undefined;
  disabled?: boolean | undefined;
}) {
  const readOnly = onCommit === undefined || disabled;
  const shown = Number.isFinite(value) ? Number(value.toFixed(4)) : 0;
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (draft !== null && document.activeElement !== input.current) setDraft(null);
  }, [draft]);

  const commit = (raw: string): void => {
    setDraft(null);
    const next = Number.parseFloat(raw);
    if (!Number.isFinite(next) || next === shown) return;
    onCommit?.(next);
  };

  return (
    <label className="mb-1.5 flex items-center justify-between gap-2">
      <span className="text-[11.5px] text-muted">{label}</span>
      <span className="flex items-center gap-1">
        <input
          ref={input}
          type="number"
          step={step}
          disabled={readOnly}
          value={draft ?? shown}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(event.currentTarget.value);
              return;
            }
            if (event.key === "Escape") {
              event.preventDefault();
              setDraft(null);
              return;
            }
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              requestAnimationFrame(() => {
                if (input.current !== null) commit(input.current.value);
              });
            }
          }}
          onBlur={(event) => commit(event.target.value)}
          className="w-[86px] rounded-sm border border-line bg-input px-2 py-[3px] text-right font-mono text-[11.5px] text-ink tabular-nums disabled:text-muted"
        />
        {unit !== undefined && <span className="w-5 font-mono text-[10px] text-subtle">{unit}</span>}
      </span>
    </label>
  );
}

export const Divider = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 mb-2 border-t border-line pt-3 font-mono text-[9.5px] tracking-[0.12em] text-subtle uppercase">
    {children}
  </div>
);
