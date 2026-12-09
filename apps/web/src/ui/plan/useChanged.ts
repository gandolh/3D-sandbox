import { useState } from "react";

export function useChanged(value: unknown): boolean {
  const [seen, setSeen] = useState<unknown>(() => value);
  if (Object.is(seen, value)) return false;
  setSeen(() => value);
  return true;
}

export const toolScope = (docId: string, levelId: string, active: boolean): string =>
  JSON.stringify([docId, levelId, active]);
