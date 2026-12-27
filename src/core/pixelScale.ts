import type Phaser from 'phaser';

export const VIEW_W = 480;
export const VIEW_H = 270;

/** How many screen pixels each art pixel gets when the picture fills the window. Rarely a whole number. */
const room = () => { const dpr = window.devicePixelRatio || 1; return Math.max(1, Math.min((innerWidth * dpr) / VIEW_W, (innerHeight * dpr) / VIEW_H)); };
/** The zoom that fills the window, in page pixels. */
export const fillZoom = () => room() / (window.devicePixelRatio || 1);

/**
 * Keeps the canvas, and the page elements over it, as big as the window allows.
 * Stretching pixel art by 3.7 makes some pixels fatter than others, and they crawl when the camera moves. So unless the zoom is whole,
 * each frame is copied up to the next whole size with hard edges, and the browser eases that down the last little bit.
 */
export function keepFilled(game: Phaser.Game, stage: HTMLElement) {
  const big = document.createElement('canvas'), g = big.getContext('2d')!;
  Object.assign(big.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', imageRendering: 'auto' });
  stage.prepend(big);
  let on = false;
  const fit = () => {
    const k = room(), dpr = window.devicePixelRatio || 1, z = k / dpr, up = Math.ceil(k);
    game.scale.setZoom(z);
    on = Math.abs(k - Math.round(k)) > 0.01; big.hidden = !on; big.style.display = on ? 'block' : 'none';
    if (on && big.width !== VIEW_W * up) { big.width = VIEW_W * up; big.height = VIEW_H * up; }
    g.imageSmoothingEnabled = false;
    // Whole device pixels here, or the art goes soft.
    const mid = (space: number, size: number) => `${Math.max(0, Math.floor(((space - size) / 2) * dpr) / dpr)}px`;
    stage.style.left = mid(innerWidth, VIEW_W * z); stage.style.top = mid(innerHeight, VIEW_H * z);
    stage.style.width = `${VIEW_W * z}px`; stage.style.height = `${VIEW_H * z}px`;
  };
  game.events.on('postrender', () => { if (on) g.drawImage(game.canvas, 0, 0, big.width, big.height); });
  addEventListener('resize', fit);
  fit();
}
