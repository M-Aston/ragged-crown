/**
 * Puzzle logic with no graphics. A level is a starting state plus "when X, then Y" rules.
 * The first rule that matches an event wins. Rules on '*' then fire by themselves for as long as they match. Because a machine is plain data, tests can
 * explore every state a player could ever reach.
 */
export type Value = number | boolean | string;
export type State = Readonly<Record<string, Value>>;
export type Test = Value | { lt?: number; gte?: number };

export interface Rule {
  on: string;
  when?: Record<string, Test>;
  set?: Record<string, Value>;
  add?: Record<string, number>;
  emit?: string[];
}

export interface Hint {
  /** The hint applies while this matches. The first match is the current step. */
  when: Record<string, Test>;
  /** Where the whisper draws the eye. */
  focus: [x: number, y: number];
  /** From a nudge to plain instructions. The first step is the focus alone. */
  lines: [where: string, what: string, how: string];
}

export interface Puzzle {
  initial: State;
  rules: Rule[];
  goal: Record<string, Test>;
  hints: Hint[];
}

export function matches(state: State, when: Record<string, Test> = {}): boolean {
  return Object.entries(when).every(([key, test]) => {
    const v = state[key];
    if (typeof test !== 'object') return v === test;
    return typeof v === 'number' && (test.lt === undefined || v < test.lt) && (test.gte === undefined || v >= test.gte);
  });
}

export function apply(puzzle: Puzzle, state: State, event: string): { state: State; emit: string[] } | null {
  const rule = puzzle.rules.find((r) => r.on === event && matches(state, r.when));
  if (!rule) return null;
  const next: Record<string, Value> = { ...state, ...rule.set };
  for (const [key, n] of Object.entries(rule.add ?? {})) next[key] = (state[key] as number) + n;
  const emit = [...(rule.emit ?? [])];
  let now: State = next;
  for (let i = 0; i < 8; i++) {
    const auto = puzzle.rules.find((r) => r.on === '*' && matches(now, r.when));
    if (!auto) break;
    now = { ...now, ...auto.set };
    emit.push(...(auto.emit ?? []));
  }
  return { state: now, emit };
}

/** Live copy used by the game. */
export class Machine {
  state: State;
  readonly puzzle: Puzzle;
  private listeners: ((name: string) => void)[] = [];

  constructor(puzzle: Puzzle, saved?: State) {
    this.puzzle = puzzle;
    this.state = { ...puzzle.initial, ...saved };
  }

  onEmit(fn: (name: string) => void) { this.listeners.push(fn); }
  is(when: Record<string, Test>) { return matches(this.state, when); }

  /** Returns true if the event meant something in the current state. */
  send(event: string): boolean {
    const r = apply(this.puzzle, this.state, event);
    if (!r) return false;
    this.state = r.state;
    for (const name of r.emit) for (const fn of this.listeners) fn(name);
    return true;
  }

  hint(): Hint | undefined { return this.puzzle.hints.find((h) => this.is(h.when)); }
}
