import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const here = dirname(fileURLToPath(import.meta.url));

export interface Config {
  scenesDir: string;
  databasePath: string;
  port: number;
  host: string;
  allowedOrigins: string[];
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

const DEV_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
];

function unset(value: unknown): unknown {
  return value === "" ? undefined : value;
}

const list = z
  .string()
  .transform((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item !== ""),
  )
  .pipe(z.array(z.string()).min(1, "Name at least one origin, or leave the variable unset for the defaults."));

const envSchema = z.object({
  SOLSTICE_SCENES_DIR: z.preprocess(unset, z.string().optional()),
  SOLSTICE_INDEX_DB: z.preprocess(unset, z.string().optional()),
  PORT: z.preprocess(unset, z.coerce.number<string>().int().min(1).max(65535).default(5174)),
  HOST: z.preprocess(unset, z.string().default("127.0.0.1")),
  SOLSTICE_ALLOWED_ORIGINS: z.preprocess(unset, list.optional()),
});

export function loadConfig(overrides: Partial<Config> = {}, env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) throw new ConfigError(z.prettifyError(parsed.error));
  const { SOLSTICE_SCENES_DIR, SOLSTICE_INDEX_DB, PORT, HOST, SOLSTICE_ALLOWED_ORIGINS } = parsed.data;
  return {
    scenesDir: overrides.scenesDir ?? SOLSTICE_SCENES_DIR ?? resolve(here, "../../../scenes"),
    databasePath: overrides.databasePath ?? SOLSTICE_INDEX_DB ?? resolve(here, "../.data/index.db"),
    port: overrides.port ?? PORT,
    host: overrides.host ?? HOST,
    allowedOrigins: overrides.allowedOrigins ?? SOLSTICE_ALLOWED_ORIGINS ?? DEV_ORIGINS,
  };
}
