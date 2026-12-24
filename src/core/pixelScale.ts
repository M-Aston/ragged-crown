export const VIEW_W = 480;
export const VIEW_H = 270;

/** Largest whole-number zoom that fits the window, in real screen pixels so it stays sharp on high-DPI displays. */
export function wholeZoom() {
  const dpr = window.devicePixelRatio || 1;
  const room = Math.min((innerWidth * dpr) / VIEW_W, (innerHeight * dpr) / VIEW_H);
  // Below double size, filling the window matters more than perfectly even pixels.
  return (room >= 2 ? Math.floor(room) : Math.max(1, room)) / dpr;
}

/** Keeps the canvas, and the page elements over it, at a whole-number zoom. */
export function keepWholeZoom(game: { scale: { setZoom(z: number): unknown } }, stage: HTMLElement) {
  const fit = () => {
    const z = wholeZoom();
    game.scale.setZoom(z);
    // Whole device pixels here too, or the art goes soft.
    const dpr = window.devicePixelRatio || 1, mid = (room: number, size: number) => `${Math.max(0, Math.floor(((room - size) / 2) * dpr) / dpr)}px`;
    stage.style.left = mid(innerWidth, VIEW_W * z); stage.style.top = mid(innerHeight, VIEW_H * z);
    stage.style.width = `${VIEW_W * z}px`; stage.style.height = `${VIEW_H * z}px`;
  };
  addEventListener('resize', fit);
  fit();
}
