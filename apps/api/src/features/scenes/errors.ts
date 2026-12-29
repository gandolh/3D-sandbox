import { ApiError } from "../../lib/api-error.js";

export class UnsafeIdError extends ApiError {
  constructor(id: string) {
    super("invalid_id", `"${id}" is not a valid scene id. Letters, digits, hyphen and underscore only`);
    this.name = "UnsafeIdError";
  }
}

export class StalePreconditionError extends ApiError {
  readonly id: string;
  readonly current: number;

  constructor(id: string, current: number) {
    super("stale", `Scene "${id}" has changed on disk since you read it`, { mtime: current });
    this.name = "StalePreconditionError";
    this.id = id;
    this.current = current;
  }
}

export class SceneExistsError extends ApiError {
  constructor(id: string) {
    super("exists", `Scene "${id}" already exists`);
    this.name = "SceneExistsError";
  }
}

export class SceneNotFoundError extends ApiError {
  constructor(id: string) {
    super("not_found", `No scene "${id}"`);
    this.name = "SceneNotFoundError";
  }
}
