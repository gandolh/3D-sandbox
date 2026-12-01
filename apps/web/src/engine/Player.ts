import { evaluate, type Sample } from "@solstice/animation";
import type { Animation } from "@solstice/schema";
import { createTimer, type Timer } from "animejs";

export class Player {
  private timer: Timer | null = null;
  private animation: Animation | null = null;

  private readonly onSample: (sample: Sample, seconds: number) => void;
  private readonly onEnd: () => void;

  constructor(onSample: (sample: Sample, seconds: number) => void, onEnd: () => void) {
    this.onSample = onSample;
    this.onEnd = onEnd;
  }

  setAnimation(animation: Animation | null): void {
    this.stop();
    this.animation = animation;
  }

  get duration(): number {
    return this.animation?.duration ?? 0;
  }

  get playing(): boolean {
    return this.timer !== null;
  }

  play(from = 0): void {
    const animation = this.animation;
    if (animation === null) return;
    this.stop();

    this.timer = createTimer({
      duration: animation.duration * 1000,
      loop: animation.loop,
      onUpdate: (timer) => {
        const seconds = timer.currentTime / 1000;
        this.onSample(evaluate(animation, seconds), seconds);
      },
      onComplete: () => {
        this.timer = null;
        this.onEnd();
      },
    });
    this.timer.seek(Math.max(0, Math.min(animation.duration, from)) * 1000);
  }

  stop(): void {
    this.timer?.pause();
    this.timer = null;
  }

  seek(seconds: number): void {
    if (this.animation === null) return;
    this.onSample(evaluate(this.animation, seconds), seconds);
  }

  dispose(): void {
    this.stop();
    this.animation = null;
  }
}
