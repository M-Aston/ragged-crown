/** Rooms cut out of solid rock. '.' is open with a wall behind it, ' ' is open to the sky, '#' is solid. */
export type Cut = [x0: number, x1: number, y0: number, y1: number, fill?: '.' | ' ' | '#'];
export function carve(W: number, H: number, cuts: Cut[]): string[] {
  const g = Array.from({ length: H }, () => Array<string>(W).fill('#'));
  for (const [x0, x1, y0, y1, c = '.'] of cuts) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g[y][x] = c;
  return g.map((r) => r.join(''));
}
export const isOpen = (c: string) => c === '.' || c === ' ';
