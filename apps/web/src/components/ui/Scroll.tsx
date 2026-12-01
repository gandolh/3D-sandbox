import { ScrollArea } from "@base-ui/react/scroll-area";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn.js";

export function Scroll({ children }: { children: ReactNode }) {
  return (
    <ScrollArea.Root className="min-h-0 flex-1">
      <ScrollArea.Viewport className="h-full w-full overscroll-contain">{children}</ScrollArea.Viewport>
      <ScrollArea.Scrollbar
        orientation="vertical"
        className={cn(
          "m-0.5 flex w-1.5 justify-center rounded-sm opacity-0 transition-opacity delay-150",
          "data-hovering:opacity-100 data-hovering:delay-0 data-scrolling:opacity-100 data-scrolling:delay-0",
        )}
      >
        <ScrollArea.Thumb className="w-full rounded-sm bg-faint/60" />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}
