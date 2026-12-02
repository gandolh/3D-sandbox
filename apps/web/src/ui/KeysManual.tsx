import { useEffect } from "react";
import { Dialog } from "../components/ui/Dialog.jsx";
import { cn } from "../lib/cn.js";
import { getState, setDialog } from "../state/store.js";
import { takesLetters } from "./cameraKeyRules.js";
import { KEY_AREAS } from "./keys.js";
import { editsText } from "./useUndoKeys.js";

export function useKeysKey(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "?" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (editsText(event.target) || takesLetters(event.target) || getState().dialog !== null) return;
      event.preventDefault();
      setDialog({ kind: "keys" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function KeysButton({ className }: { className: string }) {
  return (
    <button
      type="button"
      aria-keyshortcuts="?"
      onClick={() => setDialog({ kind: "keys" })}
      className={cn(
        "absolute flex items-center rounded-sm border border-line/70 bg-chrome/80 px-2 py-1 font-mono text-[10px] text-muted backdrop-blur-sm hover:text-ink",
        className,
      )}
    >
      Keys
    </button>
  );
}

export function KeysManual() {
  return (
    <Dialog open onOpenChange={() => setDialog(null)} title="Keys" className="w-190">
      <div className="grid max-h-[calc(100dvh-110px)] grid-cols-1 gap-x-6 gap-y-4 overflow-x-hidden overflow-y-auto sm:grid-cols-2">
        {KEY_AREAS.map((area) => (
          <section key={area.id} className="min-w-0">
            <table aria-label={area.title} className="w-full border-collapse text-[11.5px]">
              <caption className="pb-1 text-left text-[10px] font-semibold tracking-wider text-subtle uppercase">
                {area.title}
              </caption>
              <tbody>
                {area.rows.map((row) => (
                  <tr key={`${row.keys}/${row.does}`} className="border-t border-line/60">
                    <th scope="row" className="w-[42%] py-[3px] pr-2 text-left align-top font-normal">
                      <kbd className="rounded-sm border border-line bg-input px-1.5 py-px font-mono text-[10.5px] text-ink">
                        {row.keys}
                      </kbd>
                    </th>
                    <td className="py-[3px] text-muted">{row.does}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
