/**
 * Shared types for preact-signal-router: the route-config union, the
 * guard/resolver/redirect contracts, the animation config, the router instance,
 * and the type-level machinery that powers strictly-typed navigation.
 */

import type { ReadonlySignal } from "@preact/signals";
import type { JSX } from "preact";

/* ─────────────────────────── matching ─────────────────────────── */

export type MatchStrategy = "full" | "prefix";

export type RouteParams = Record<string, string>;

export type RouteData = Record<string, any>;

export type MatchResult<TParams = RouteParams> =
  | { isMatch: false; params?: never }
  | { isMatch: true; params: TParams };

/* ─────────────────────────── snapshot ─────────────────────────── */

/** An immutable description of the currently-matched route. */
export interface RouteSnapshot {
  /** The matched path, with params substituted (e.g. `/event/42`). */
  path: string;
  /** Positional params captured from `:name` segments. */
  params: RouteParams;
  /** Parsed query string. */
  query: RouteParams;
  /** Static route `data` merged with resolver output and navigation `data`. */
  data: RouteData;
}

/** Context handed to every guard, resolver and redirect function. */
export interface FnCtx {
  /** The snapshot we are leaving, or `null` on the first navigation. */
  from: RouteSnapshot | null;
  /** The snapshot we are navigating to (params/query already filled in). */
  to: RouteSnapshot;
  /** Aborts when a newer navigation supersedes this one. */
  signal: AbortSignal;
}

/* ────────────────────── guards / resolvers ────────────────────── */

export interface RedirectObject {
  redirectTo: string;
  replace?: boolean;
  data?: RouteData;
}

export type Redirect = string | RedirectObject;

export type GuardResult = boolean | Redirect;

export type Guard = (ctx: FnCtx) => GuardResult | Promise<GuardResult>;

export type Resolver<T = any> = (ctx: FnCtx) => T | Promise<T>;

export type RedirectFn = (ctx: FnCtx) => Redirect | Promise<Redirect>;

/* ─────────────────────── component shapes ─────────────────────── */

export type PageComponent = () => JSX.Element | null;

export type LazyComponent = () => Promise<PageComponent>;

export type LayoutComponent = (props: {
  children: JSX.Element | null;
}) => JSX.Element | null;

/* ─────────────────────────── route config ─────────────────────── */

export interface RouteConfigBase {
  path: string;
  canActivate?: Guard[];
  canDeactivate?: Guard[];
  resolve?: Record<string, Resolver>;
  data?: RouteData;
  pathMatch?: MatchStrategy;
}

export interface RouteConfigWithComponent extends RouteConfigBase {
  component: PageComponent;
}

export interface RouteConfigWithLazyComponent extends RouteConfigBase {
  lazyComponent: LazyComponent;
}

export interface RouteConfigWithPreloadComponent extends RouteConfigBase {
  preloadComponent: LazyComponent;
}

export interface RouteConfigWithRedirect extends RouteConfigBase {
  redirectTo: Redirect | RedirectFn;
}

export interface RouteConfigWithChildren extends RouteConfigBase {
  children: RouteConfig[];
  layout?: LayoutComponent;
}

export type RouteConfig =
  | RouteConfigWithComponent
  | RouteConfigWithLazyComponent
  | RouteConfigWithPreloadComponent
  | RouteConfigWithRedirect
  | RouteConfigWithChildren;

/** Options accepted by every builder method (everything except `path`). */
export type RouteOptions = Omit<RouteConfigBase, "path">;

/** `addChildren` also accepts a wrapping `layout`. */
export type ChildrenOptions = RouteOptions & { layout?: LayoutComponent };

/* ─────────────────────────── animations ───────────────────────── */

export type NavDirection = "forward" | "back" | "root";

/** The pair of CSS classes applied to the two layers during a transition. */
export interface AnimationLayers {
  /** Applied to the entering (incoming) page while it animates in. */
  enter: string;
  /** Applied to the leaving (outgoing) page while it animates out. */
  leave: string;
}

/**
 * Fine-grained animation configuration. Anything omitted falls back to the
 * built-in ion-router-style defaults.
 */
export interface AnimationConfig {
  /** Transition duration in milliseconds. Default `280`. */
  duration?: number;
  /** CSS easing function. Default `cubic-bezier(0.36, 0.66, 0.04, 1)`. */
  easing?: string;
  /** Override the classes used for a forward push (iOS slide by default). */
  forward?: Partial<AnimationLayers>;
  /** Override the classes used for a back navigation (iOS slide by default). */
  back?: Partial<AnimationLayers>;
  /**
   * Opt navigateRoot INTO an animation. Omitted (the default) → navigateRoot is
   * instant. Pass `{}` for the built-in fade, or your own enter/leave classes.
   */
  root?: Partial<AnimationLayers>;
}

/** `true` for defaults, or a config object to customise. `false`/omitted = off. */
export type AnimationsOption = boolean | AnimationConfig;

/** Fully-resolved animation settings used by the outlet at runtime. */
export interface ResolvedAnimations {
  duration: number;
  easing: string;
  forward: AnimationLayers;
  back: AnimationLayers;
  /** `null` when navigateRoot is instant (the default); classes when opted in. */
  root: AnimationLayers | null;
}

/* ─────────────────────────── options ──────────────────────────── */

export interface RouterOptions {
  /**
   * Deploy base path, e.g. `"/web"` when the app lives at `company.com/web/`.
   * Incoming URLs are stripped of it; outgoing browser URLs are prefixed with
   * it. Default `""`.
   */
  base?: string;
  /**
   * Enable ion-router-style transitions. `true` uses the defaults; pass an
   * {@link AnimationConfig} to customise duration/easing/per-direction classes.
   */
  animations?: AnimationsOption;
}

export interface NavigateOptions {
  /** Extra data merged into the snapshot's `data`. */
  data?: RouteData;
  /** Use `history.replaceState` instead of `pushState`. */
  replace?: boolean;
  /**
   * Force a direction/animation for this one navigation, or `false` to skip the
   * animation entirely. Defaults to the direction implied by the method called.
   */
  animation?: NavDirection | false;
  /** Trap the browser back button on the resulting entry (guard-rail). */
  disableBackNavigation?: boolean;
}

/* ──────────────────── typed-path machinery ─────────────────────── */

type Prettify<T> = { [K in keyof T]: T[K] } & {};

/** Extract `{ name: string }` for every `:name` segment in a path pattern. */
export type ExtractParams<P extends string> = P extends `${string}:${infer Param}/${infer Rest}`
  ? { [K in Param]: string } & ExtractParams<`/${Rest}`>
  : P extends `${string}:${infer Param}`
    ? { [K in Param]: string }
    : {};

/** Prettified params object for a pattern (e.g. `/event/:id` → `{ id: string }`). */
export type PathParams<P extends string> = Prettify<ExtractParams<P>>;

/** Paths that carry no params and no wildcard — navigable as a bare string. */
type StaticPath<P extends string> = P extends `${string}:${string}`
  ? never
  : P extends `${string}**${string}`
    ? never
    : P;

export type NoParamPaths<TPaths extends string> = TPaths extends string
  ? StaticPath<TPaths>
  : never;

/**
 * The branded string returned by `router.path(...)`. Navigation methods accept
 * it in place of a raw string so that only paths produced from a registered
 * pattern (with the right params) can be passed through.
 */
export type RoutePath = string & { readonly __routePath: unique symbol };

/** What a navigation method will accept for a router with paths `TPaths`. */
export type NavigateTarget<TPaths extends string> = NoParamPaths<TPaths> | RoutePath;

/** Arguments of `router.path` for a given pattern: params (if any) then query. */
export type PathArgs<P extends string> = keyof ExtractParams<P> extends never
  ? [query?: RouteParams]
  : [params: PathParams<P>, query?: RouteParams];

/**
 * Build a typed, branded URL from a registered pattern. Params are required and
 * checked; an optional trailing query object is appended as `?a=b`.
 *
 * @example router.path("/event/:id", { id: "42" }, { tab: "guide" })
 */
export type PathFn<TPaths extends string> = <P extends TPaths>(
  pattern: P,
  ...args: PathArgs<P>
) => RoutePath;

/**
 * A route config array branded with the union of every path it registers, so
 * that `createRouter` can offer strictly-typed navigation.
 */
export type RouterConfig<TPaths extends string = string> = RouteConfig[] & {
  readonly __paths?: TPaths;
};

/* ─────────────────────────── instance ─────────────────────────── */

export interface RouterInstance<TPaths extends string = string> {
  /** The active route snapshot, or `null` before the first navigation. */
  snapshot$: ReadonlySignal<RouteSnapshot | null>;
  /** The component to render for the active route. */
  component$: ReadonlySignal<PageComponent | null>;
  /** `true` while a navigation is resolving (guards/resolvers/lazy load). */
  pending$: ReadonlySignal<boolean>;
  /** Direction of the most recent navigation — drives the outlet's animation. */
  direction$: ReadonlySignal<NavDirection | null>;
  /** Increments on every committed navigation; lets the outlet key transitions. */
  navId$: ReadonlySignal<number>;
  /** Resolved animation settings, or `null` when animations are disabled. */
  animations: ResolvedAnimations | null;
  /** Push a new route with a forward animation. */
  navigateForward: (to: NavigateTarget<TPaths>, options?: NavigateOptions) => Promise<void>;
  /** Navigate back: to `to` if given, otherwise pop to the previous stack entry. */
  navigateBack: (to?: NavigateTarget<TPaths>, options?: NavigateOptions) => Promise<void>;
  /** Reset the stack to `to` with a root (fade) animation. */
  navigateRoot: (to: NavigateTarget<TPaths>, options?: NavigateOptions) => Promise<void>;
  /** Build a typed URL from a registered pattern with params/query. */
  path: PathFn<TPaths>;
  /** Wire up popstate + perform the initial navigation. Returns a cleanup fn. */
  register: () => () => void;
}
