import { Select as BaseSelect } from "@base-ui/react/select";
import { useRef } from "react";
import { cn } from "../../lib/cn.js";
import { panel, row } from "./looks.js";

export interface SelectItem<Value extends string> {
  value: Value;
  label: string;
  /** The row is shown dimmed and cannot be picked. */
  disabled?: boolean;
}

export interface SelectProps<Value extends string> {
  label: string;
  items: readonly SelectItem<Value>[];
  value: Value;
  onValueChange: (value: Value) => void;
  disabled?: boolean;
  title?: string | undefined;
  className?: string;
  /** For the text on the button, such as how wide it may get. */
  valueClassName?: string;
  focusAfterPick?: () => HTMLElement | null;
}

export function Select<Value extends string>({
  label,
  items,
  value,
  onValueChange,
  disabled,
  title,
  className,
  valueClassName,
  focusAfterPick,
}: SelectProps<Value>) {
  const picked = useRef(false);
  const finalFocus =
    focusAfterPick === undefined ? undefined : () => (picked.current ? (focusAfterPick() ?? true) : true);
  return (
    <BaseSelect.Root
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
      onOpenChange={(open, details) => {
        picked.current = !open && details.reason === "item-press";
      }}
      disabled={disabled ?? false}
    >
      <BaseSelect.Trigger
        aria-label={label}
        title={title}
        className={cn(
          "flex items-center justify-between gap-1.5 rounded-sm border border-line outline-none",
          "data-disabled:opacity-40 data-popup-open:border-accent",
          className,
        )}
      >
        <BaseSelect.Value className={cn("truncate", valueClassName)} />
        <BaseSelect.Icon aria-hidden className="text-[9px] text-subtle">
          ▾
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          sideOffset={3}
          collisionPadding={8}
          className="z-popup outline-none"
        >
          <BaseSelect.Popup finalFocus={finalFocus} className={cn(panel, "min-w-(--anchor-width)")}>
            <BaseSelect.List className="max-h-(--available-height) overflow-y-auto p-1">
              {items.map((item) => (
                <BaseSelect.Item
                  key={item.value}
                  value={item.value}
                  disabled={item.disabled ?? false}
                  className={cn(row, "grid grid-cols-[0.75rem_1fr]")}
                >
                  <BaseSelect.ItemIndicator aria-hidden className="col-start-1 text-[10px] text-accent">
                    ✓
                  </BaseSelect.ItemIndicator>
                  <BaseSelect.ItemText className="col-start-2">{item.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
