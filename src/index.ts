/**
 * preact-signal-router — a fully-typed, Angular-style router for Preact built
 * entirely on `@preact/signals`. Typed navigation, guards, resolvers,
 * lazy/preload routes, base-path deploy and opt-in ion-router transitions.
 * Signal-first, zero re-render.
 *
 * @packageDocumentation
 */

// Config builder + authoring utilities
export { createGuard, createRedirect, createResolver, createRouterConfig } from "./builder";
export type { RouterBuilder } from "./builder";

// Router instance
export { createRouter } from "./router";

// Outlet
export { RouterOutlet } from "./outlet";

// Animations (advanced: reuse the resolver / style injector)
export { ensureAnimationStyles, resolveAnimations } from "./animations";

// Pure path utilities
export { addSlash, joinPaths, matchPath, mergePath, parseUrl } from "./match";

// Route-tree flattening (advanced)
export { makeRoutesFlatten, mergeRoutes } from "./flatten";

// Types
export type {
  AnimationConfig,
  AnimationLayers,
  AnimationsOption,
  ExtractParams,
  FnCtx,
  Guard,
  GuardResult,
  LayoutComponent,
  LazyComponent,
  MatchResult,
  MatchStrategy,
  NavDirection,
  NavigateOptions,
  NavigateTarget,
  NoParamPaths,
  PageComponent,
  PathArgs,
  PathFn,
  PathParams,
  Redirect,
  RedirectFn,
  RedirectObject,
  ResolvedAnimations,
  Resolver,
  RouteConfig,
  RouteConfigBase,
  RouteConfigWithChildren,
  RouteConfigWithComponent,
  RouteConfigWithLazyComponent,
  RouteConfigWithPreloadComponent,
  RouteConfigWithRedirect,
  RouteData,
  RouteOptions,
  RouteParams,
  RouteSnapshot,
  RoutePath,
  RouterConfig,
  RouterInstance,
  RouterOptions,
  ChildrenOptions,
} from "./types";
