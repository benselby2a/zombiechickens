// Fullscreen toggle (desktop browsers and iPadOS; iPhone Safari has no fullscreen API, so it
// relies on "Add to Home Screen" instead). Must be called from a user gesture.
const d = typeof document === "undefined" ? null : document;
export const canFullscreen = () => !!d && !!(d.fullscreenEnabled || d.webkitFullscreenEnabled);
export const isFullscreen = () => !!d && !!(d.fullscreenElement || d.webkitFullscreenElement);

export function toggleFullscreen() {
  if (!canFullscreen()) return;
  if (isFullscreen()) {
    (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  } else {
    const el = d.documentElement;
    const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    if (p && p.catch) p.catch(() => {});
  }
}
