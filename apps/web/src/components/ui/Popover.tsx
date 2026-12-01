import { Popover as BasePopover } from "@base-ui/react/popover";
import { type ReactNode, useRef } from "react";
import { cn } from "../../lib/cn.js";

const FOCUSABLE = "input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)";

export interface PointPopoverProps {
  at: readonly [number, number];
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  testId?: string;
}

export function PointPopover({ at, label, onClose, children, className, testId }: PointPopoverProps) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  return (
    <>
      <span
        ref={anchorRef}
        aria-hidden
        style={{ left: at[0], top: at[1] }}
        className="pointer-events-none absolute size-0"
      />
      <BasePopover.Root
        open
        modal={false}
        onOpenChange={(next, details) => {
          if (!next && details.reason === "escape-key" && !details.event.defaultPrevented) onClose();
        }}
      >
        <BasePopover.Portal>
          <BasePopover.Positioner anchor={anchorRef} side="bottom" align="start" sideOffset={0} className="z-popup">
            <BasePopover.Popup
              ref={popupRef}
              aria-label={label}
              data-testid={testId}
              initialFocus={() =>
                popupRef.current?.querySelector<HTMLElement>("[data-autofocus]") ??
                popupRef.current?.querySelector<HTMLElement>(FOCUSABLE) ??
                true
              }
              className={cn("rounded-sm border border-line bg-chrome p-2.5 text-ink shadow-lg outline-none", className)}
            >
              {children}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    </>
  );
}
