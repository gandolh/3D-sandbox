import { Radio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { type ReactNode, useId } from "react";
import { cn } from "../../lib/cn.js";

export interface RadioOption<Value extends string> {
  value: Value;
  label: ReactNode;
}

export interface RadioGroupProps<Value extends string> {
  label: string;
  options: readonly RadioOption<Value>[];
  value: Value;
  onValueChange: (value: Value) => void;
  className?: string;
}

export function RadioGroup<Value extends string>({
  label,
  options,
  value,
  onValueChange,
  className,
}: RadioGroupProps<Value>) {
  const labelId = useId();
  return (
    <>
      <span id={labelId} className="sr-only">
        {label}
      </span>
      <BaseRadioGroup<Value>
        aria-labelledby={labelId}
        value={value}
        onValueChange={onValueChange}
        className="inline-flex w-fit rounded-sm border border-line bg-panel"
      >
        {options.map((option, i) => (
          <Radio.Root
            key={option.value}
            value={option.value}
            className={cn(
              "px-2.5 py-1.5 text-muted select-none",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent data-checked:focus-visible:outline-accent-ink",
              "hover:not-data-checked:text-ink data-checked:bg-accent data-checked:text-accent-ink",
              i > 0 && "border-l border-line",
              className,
            )}
          >
            {option.label}
          </Radio.Root>
        ))}
      </BaseRadioGroup>
    </>
  );
}
