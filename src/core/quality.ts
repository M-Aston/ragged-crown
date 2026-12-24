/** Turns effects down, one step at a time, if frames run long. Anything a puzzle needs is never touched. */
export class Quality {
  private slow = 0;
  private step = 0;
  constructor(private steps: (() => void)[]) {}

  frame(ms: number) {
    if (ms > 250) return; // the tab was hidden
    this.slow = Math.max(0, this.slow + (ms > 20 ? ms : -ms * 0.5));
    if (this.slow > 1500 && this.step < this.steps.length) { this.steps[this.step++](); this.slow = 0; }
  }
}
