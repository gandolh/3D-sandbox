import { z } from "zod";

export const Id = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_-]*$/, "must start with a letter, then letters/digits/-/_")
  .min(1)
  .max(64);

export type Id = z.infer<typeof Id>;

export const MaterialId = Id;
export const AssetId = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_./-]*$/, "manifest path segment")
  .max(128);
