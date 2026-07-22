/**
 * `RouterOutlet` renders the active route's component. When the router was
 * created with `animations`, it keeps the outgoing page mounted alongside the
 * incoming one for the duration of the transition and applies the ion-style
 * enter/leave classes derived from `direction$`.
 *
 * Both outlets are the deliberate component-swapping boundary — but they still
 * follow the zero-rerender rules: the outlet components mount once and never
 * re-render. Everything reactive (which component, which classes, which key)
 * flows through `useComputed` signals and `<Show>`, so only the bound DOM and
 * the swapped subtrees update.
 */

import { useComputed, useSignal, useSignalEffect } from "@preact/signals";
import { Show } from "@preact/signals/utils";
import { useEffect, useRef } from "preact/hooks";
import { ensureAnimationStyles } from "./animations";
import type { AnimationLayers, NavDirection, PageComponent, RouterInstance } from "./types";

/** One page layer: the component plus the navigation id that produced it. */
interface Layer {
  Comp: PageComponent;
  navId: number;
}

const AnimatedOutlet = ({ router }: { router: RouterInstance<any> }) => {
  const anims = router.animations!;

  // The layers for a direction. `root` is null unless the user opted in — that
  // null is what makes navigateRoot instant (no leaving layer, no enter class).
  const layersFor = (d: NavDirection): AnimationLayers | null =>
    d === "back" ? anims.back : d === "root" ? anims.root : anims.forward;

  // The only local writable state: the outgoing page during a transition.
  const leaving$ = useSignal<Layer | null>(null);

  // Everything the DOM needs is derived — no `.value` in the render path, so
  // this component never re-renders.
  const dir$ = useComputed<NavDirection>(() => router.direction$.value ?? "forward");
  const layers$ = useComputed<AnimationLayers | null>(() => layersFor(dir$.value));
  const leaveClass$ = useComputed(
    () => `psr-layer psr-leaving-layer ${layers$.value?.leave ?? ""}`,
  );
  const enterClass$ = useComputed(
    () => `psr-layer ${leaving$.value && layers$.value ? layers$.value.enter : ""}`,
  );

  // A fresh object on every committed navigation (navId changes) so `<Show>`
  // re-keys the page and the enter animation replays — even between two routes
  // that happen to render the same component.
  const current$ = useComputed<Layer | null>(() => {
    const Comp = router.component$.value;
    return Comp ? { Comp, navId: router.navId$.value } : null;
  });

  const prevRef = useRef<{ navId: number; Comp: PageComponent | null }>({
    navId: router.navId$.peek(),
    Comp: router.component$.peek(),
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Drive the transition purely through signals — no component re-render.
  useSignalEffect(() => {
    const navId = router.navId$.value; // subscribe to committed navigations
    const prev = prevRef.current;
    if (prev.navId === navId) return;

    const Comp = router.component$.peek();
    const d = router.direction$.peek();
    // Animate only when the direction has configured layers. navigateRoot is
    // instant by default (root layers are null) → falls through to an immediate
    // swap, matching ion-router.
    const animate = d !== null && layersFor(d) !== null;
    const leavingComp = prev.Comp;
    prevRef.current = { navId, Comp };

    if (leavingComp && Comp && animate) {
      leaving$.value = { Comp: leavingComp, navId };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        leaving$.value = null;
      }, anims.duration + 60);
    } else {
      leaving$.value = null;
    }
  });

  useEffect(() => {
    ensureAnimationStyles();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const style = {
    "--psr-dur": `${anims.duration}ms`,
    "--psr-ease": anims.easing,
  } as Record<string, string>;

  return (
    <div class="psr-outlet" style={style}>
      <Show when={leaving$}>
        {(layer) => (
          <div class={leaveClass$} key={`psr-leave-${layer.navId}`}>
            <layer.Comp />
          </div>
        )}
      </Show>
      <Show when={current$}>
        {(layer) => (
          <div class={enterClass$} key={`psr-page-${layer.navId}`}>
            <layer.Comp />
          </div>
        )}
      </Show>
    </div>
  );
};

const SimpleOutlet = ({ router }: { router: RouterInstance<any> }) => {
  // Bind the active component through a computed so the outlet never re-renders —
  // only the swapped subtree does.
  const view$ = useComputed(() => {
    const Component = router.component$.value;
    return Component ? <Component /> : null;
  });
  return <>{view$}</>;
};

/**
 * Mount this once, wherever routed content should appear. It calls
 * `router.register()` on mount (wiring popstate + the initial navigation) and
 * renders the active component — animated if the router opted in.
 */
export const RouterOutlet = ({ router }: { router: RouterInstance<any> }) => {
  useEffect(() => router.register(), [router]);

  return router.animations ? <AnimatedOutlet router={router} /> : <SimpleOutlet router={router} />;
};
