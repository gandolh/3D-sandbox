import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn.js";
import { panel, row } from "./looks.js";

const markedRow = cn(row, "grid grid-cols-[0.75rem_1fr]");

export interface MenuProps {
  /** The `<button>` that opens it. */
  trigger: ReactElement;
  disabled?: boolean;
  children: ReactNode;
}

export function Menu({ trigger, disabled = false, children }: MenuProps) {
  return (
    <BaseMenu.Root disabled={disabled}>
      <BaseMenu.Trigger render={trigger} className="data-disabled:opacity-40 data-popup-open:border-accent" />
      <BaseMenu.Portal>
        <BaseMenu.Positioner align="start" sideOffset={3} collisionPadding={8} className="z-popup outline-none">
          <BaseMenu.Popup
            className={cn(panel, "max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto p-1")}
          >
            {children}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export interface MenuChoiceProps<Value extends string> {
  label: string;
  items: readonly { value: Value; label: string }[];
  value: Value;
  onValueChange: (value: Value) => void;
}

/** One of several. A pick closes the menu, as it closes a Select. */
export function MenuChoice<Value extends string>({ label, items, value, onValueChange }: MenuChoiceProps<Value>) {
  return (
    <BaseMenu.RadioGroup aria-label={label} value={value} onValueChange={onValueChange}>
      {items.map((item) => (
        <BaseMenu.RadioItem key={item.value} value={item.value} closeOnClick className={markedRow}>
          <BaseMenu.RadioItemIndicator aria-hidden className="col-start-1 text-[10px] text-accent">
            ✓
          </BaseMenu.RadioItemIndicator>
          <span className="col-start-2">{item.label}</span>
        </BaseMenu.RadioItem>
      ))}
    </BaseMenu.RadioGroup>
  );
}

export interface MenuCheckboxProps {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  title?: string | undefined;
}

/** On or off. The menu stays open, so the 3D view behind it shows the change. */
export function MenuCheckbox({ label, checked, onCheckedChange, disabled = false, title }: MenuCheckboxProps) {
  return (
    <BaseMenu.CheckboxItem
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      title={title}
      className={markedRow}
    >
      <span
        aria-hidden
        className={cn(
          "col-start-1 flex size-3 items-center justify-center rounded-sm border text-[9px] leading-none font-bold",
          checked ? "border-accent bg-accent text-accent-ink" : "border-line bg-input",
        )}
      >
        {checked && "✓"}
      </span>
      <span className="col-start-2">{label}</span>
    </BaseMenu.CheckboxItem>
  );
}

export function MenuSeparator() {
  return <BaseMenu.Separator className="mx-1 my-1 h-px bg-line" />;
}
