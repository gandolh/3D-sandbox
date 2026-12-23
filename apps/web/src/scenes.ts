import elmsgate from "../../../scenes/elmsgate.scene.json";
import greenhollow from "../../../scenes/greenhollow.scene.json";
import villaCarpathia from "../../../scenes/villa-carpathia.scene.json";

export interface BundledScene {
  id: string;
  title: string;
  json: unknown;
}

export const SCENES: readonly BundledScene[] = [
  { id: "greenhollow", title: "Greenhollow", json: greenhollow },
  { id: "elmsgate", title: "Elmsgate", json: elmsgate },
  { id: "villa-carpathia", title: "Villa Carpathia", json: villaCarpathia },
];

export const DEFAULT_SCENE_ID = "greenhollow";

export function sceneById(id: string): BundledScene | undefined {
  return SCENES.find((s) => s.id === id);
}

// Under `npm run dev` every Save writes one of these files. Without this line Vite replaces the store as well, and the
// open scene goes with it.
import.meta.hot?.accept();
