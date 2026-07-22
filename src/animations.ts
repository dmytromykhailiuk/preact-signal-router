/**
 * ion-router-style page transitions.
 *
 * Defaults match ion-router: `navigateForward` / `navigateBack` use the iOS
 * horizontal-slide transition (entering page slides in, leaving page parallaxes
 * out and dims), and `navigateRoot` is **instant** — it renders no leaving
 * layer, like `NavController.navigateRoot`.
 *
 * Everything is configurable via {@link AnimationConfig}: duration, easing, and
 * per-direction enter/leave classes. `root` is instant unless you opt in by
 * passing a `root` config (which defaults to a built-in fade, or your own
 * classes + CSS).
 *
 * A single `<style>` tag is injected the first time an animated outlet mounts;
 * per-router duration/easing are applied as inline CSS custom properties so
 * multiple routers can coexist.
 */

import type { AnimationConfig, AnimationsOption, ResolvedAnimations } from "./types";

const BASE = {
  // ion-router iOS defaults.
  duration: 540,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
  forward: { enter: "psr-enter-forward", leave: "psr-leave-forward" },
  back: { enter: "psr-enter-back", leave: "psr-leave-back" },
};

const ROOT_DEFAULT = { enter: "psr-enter-root", leave: "psr-leave-root" };

/** Turn the public `animations` option into fully-resolved settings (or null). */
export const resolveAnimations = (
  option: AnimationsOption | undefined,
): ResolvedAnimations | null => {
  if (!option) return null;
  const cfg: AnimationConfig = option === true ? {} : option;
  return {
    duration: cfg.duration ?? BASE.duration,
    easing: cfg.easing ?? BASE.easing,
    forward: { ...BASE.forward, ...cfg.forward },
    back: { ...BASE.back, ...cfg.back },
    // navigateRoot is instant by default; opt in by configuring `root` (which
    // falls back to the built-in fade, or use your own classes).
    root: cfg.root ? { ...ROOT_DEFAULT, ...cfg.root } : null,
  };
};

export const ANIMATION_STYLE_ID = "psr-anim-styles";

// ion-router iOS transition constants: entering page from ~off-right to center,
// leaving page parallaxes to ~off-left and dims to 0.8 (and vice-versa for back).
// `root` is an opt-in crossfade.
const CSS = `
.psr-outlet { position: relative; overflow: hidden; }
/* The current page stays IN FLOW so the outlet is as tall as its content — no
   explicit height needed on the outlet or its parent. */
.psr-layer { position: relative; will-change: transform, opacity; }
/* Only the outgoing page is lifted out of flow, overlaying the incoming one for
   the duration of the transition. */
.psr-leaving-layer { position: absolute; inset: 0; }
@keyframes psr-in-forward { from { transform: translateX(99.5%); } to { transform: translateX(0); } }
@keyframes psr-out-forward { from { transform: translateX(0); opacity: 1; } to { transform: translateX(-33%); opacity: 0.8; } }
@keyframes psr-in-back { from { transform: translateX(-33%); opacity: 0.8; } to { transform: translateX(0); opacity: 1; } }
@keyframes psr-out-back { from { transform: translateX(0); } to { transform: translateX(99.5%); } }
@keyframes psr-in-root { from { opacity: 0; } to { opacity: 1; } }
@keyframes psr-out-root { from { opacity: 1; } to { opacity: 0; } }
.psr-enter-forward { animation: psr-in-forward var(--psr-dur, 540ms) var(--psr-ease, ease) both; z-index: 2; }
.psr-leave-forward { animation: psr-out-forward var(--psr-dur, 540ms) var(--psr-ease, ease) both; z-index: 1; }
.psr-enter-back { animation: psr-in-back var(--psr-dur, 540ms) var(--psr-ease, ease) both; z-index: 1; }
.psr-leave-back { animation: psr-out-back var(--psr-dur, 540ms) var(--psr-ease, ease) both; z-index: 2; }
.psr-enter-root { animation: psr-in-root var(--psr-dur, 540ms) var(--psr-ease, ease) both; z-index: 2; }
.psr-leave-root { animation: psr-out-root var(--psr-dur, 540ms) var(--psr-ease, ease) both; z-index: 1; }
@media (prefers-reduced-motion: reduce) {
  .psr-enter-forward, .psr-leave-forward,
  .psr-enter-back, .psr-leave-back,
  .psr-enter-root, .psr-leave-root { animation-duration: 1ms !important; }
}
`;

/** Inject the default animation stylesheet once (no-op on the server). */
export const ensureAnimationStyles = (): void => {
  if (typeof document === "undefined") return;
  if (document.getElementById(ANIMATION_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = ANIMATION_STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
};
