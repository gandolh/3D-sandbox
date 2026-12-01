import { useEffect } from "react";
import { openScene, refreshScenes, saveOpenScene } from "./lib/scene-source.js";
import { getState, useStore } from "./state/store.js";
import { Inspector } from "./ui/Inspector.jsx";
import { PlanView } from "./ui/PlanView.jsx";
import { SceneDialogs } from "./ui/SceneDialogs.jsx";
import { SceneTree } from "./ui/SceneTree.jsx";
import { Timeline } from "./ui/Timeline.jsx";
import { Toolbar } from "./ui/Toolbar.jsx";
import { Viewport } from "./ui/Viewport.jsx";

export function App() {
  const status = useStore((s) => s.status);
  const alert = useStore((s) => s.alert);
  const showPlan = useStore((s) => s.showPlan);
  const findings = useStore((s) => s.findings);
  const errors = findings.filter((f) => f.severity === "error").length;

  useEffect(() => {
    void refreshScenes().then(() => openScene(getState().sceneId));
  }, []);

  return (
    <div className="flex h-full flex-col">
      <Toolbar onSave={() => void saveOpenScene()} />
      <div className="flex min-h-0 flex-1">
        <SceneTree />
        <div className={showPlan ? "hidden" : "flex min-w-0 flex-1"}>
          <Viewport />
        </div>
        {showPlan && <PlanView />}
        <Inspector />
      </div>
      <Timeline />
      <SceneDialogs />

      <footer
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="flex h-[22px] shrink-0 items-center gap-3 border-t border-line bg-chrome px-3.5 font-mono text-[10px] text-subtle"
      >
        {alert === null ? (
          <span>{status}</span>
        ) : (
          <span role="alert" className="text-danger">
            {status}
          </span>
        )}
        {errors > 0 && <span className="text-danger">{errors} error(s)</span>}
        {errors === 0 && findings.length > 0 && <span className="text-warn">{findings.length} warning(s)</span>}
      </footer>
    </div>
  );
}
