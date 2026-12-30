/** The castle from bottom to top: the eight big rooms, and the passages (11 to 19) that join them. */
export const ORDER = [1, 11, 2, 12, 19, 3, 13, 4, 14, 5, 15, 6, 16, 18, 7, 17, 8];
/** The two ways it can end. */
export const CELL = 21, ROAD = 22;
/** How far up a place is. Endings aren't anywhere on the way up. */
export const rank = (n: number) => ORDER.indexOf(n);
export const after = (n: number) => (rank(n) < 0 ? undefined : (ORDER[rank(n) + 1] as number | undefined));
