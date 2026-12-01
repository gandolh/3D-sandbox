import { planSvg } from "@solstice/drawing";
import type { SceneDocument } from "@solstice/schema";
import { useMemo } from "react";
import { Scroll } from "../../components/ui/Scroll.jsx";

export function PlanSheet({ doc, levelId }: { doc: SceneDocument; levelId: string | undefined }) {
  const svg = useMemo(() => {
    try {
      return planSvg(doc, levelId === undefined ? {} : { levelId });
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [doc, levelId]);

  if (typeof svg !== "string") {
    return (
      <div
        role="alert"
        className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-viewport px-6 text-center text-[11.5px] text-danger"
      >
        This level cannot be drawn as a sheet: {svg.error}
      </div>
    );
  }

  return (
    <div data-testid="plan-sheet" className="flex min-h-0 min-w-0 flex-1 flex-col bg-viewport">
      <Scroll>
        <div className="flex justify-center p-6">
          <div
            className="rounded-sm bg-white p-2 shadow-lg [&>svg]:h-auto [&>svg]:max-w-full"
            // eslint-disable-next-line no-restricted-syntax -- built by `planSvg` from this repo's own document; see above
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      </Scroll>
    </div>
  );
}
