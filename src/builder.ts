/**
 * The fluent route-config builder. Every `add*` call is tracked at the type
 * level so `createRouterConfig` yields a config branded with the union of every
 * registered path — which in turn powers strictly-typed navigation.
 */

import type {
  ChildrenOptions,
  Guard,
  LazyComponent,
  PageComponent,
  Redirect,
  RedirectFn,
  Resolver,
  RouteConfig,
  RouteConfigWithChildren,
  RouteConfigWithComponent,
  RouteConfigWithLazyComponent,
  RouteConfigWithPreloadComponent,
  RouteConfigWithRedirect,
  RouteOptions,
  RouterConfig,
} from "./types";

/** Concatenate a parent prefix with each child path in a (possibly-union) `C`. */
type JoinPath<P extends string, C extends string> = C extends string ? `${P}${C}` : never;

export interface RouterBuilder<TPaths extends string = never> {
  /** Register an eagerly-bundled page component. */
  addPage<P extends string>(
    path: P,
    component: PageComponent,
    options?: RouteOptions,
  ): RouterBuilder<TPaths | P>;
  /** Register a code-split page loaded on demand when the route activates. */
  addLazyPage<P extends string>(
    path: P,
    lazyComponent: LazyComponent,
    options?: RouteOptions,
  ): RouterBuilder<TPaths | P>;
  /** Register a code-split page whose import starts immediately (preloaded). */
  addPreloadPage<P extends string>(
    path: P,
    preloadComponent: LazyComponent,
    options?: RouteOptions,
  ): RouterBuilder<TPaths | P>;
  /** Register a redirect (string / redirect-object / function). */
  addRedirect<P extends string>(
    path: P,
    redirectTo: Redirect | RedirectFn,
    options?: RouteOptions,
  ): RouterBuilder<TPaths | P>;
  /**
   * Register a group of child routes under `path`, optionally wrapped in a
   * `layout`. For typed paths the callback must **return** its builder (e.g.
   * `(b) => b.addPage(...).addPage(...)`).
   */
  addChildren<P extends string, C extends string>(
    path: P,
    fn: (builder: RouterBuilder) => RouterBuilder<C>,
    options?: ChildrenOptions,
  ): RouterBuilder<TPaths | JoinPath<P, C>>;
}

const createBuilder = <TPaths extends string = never>(
  routes: RouteConfig[],
): RouterBuilder<TPaths> => {
  const builder = {
    addLazyPage(path: string, lazyComponent: LazyComponent, options?: RouteOptions) {
      routes.push({ path, lazyComponent, ...options } as RouteConfigWithLazyComponent);
      return builder;
    },
    addPreloadPage(path: string, preloadComponent: LazyComponent, options?: RouteOptions) {
      routes.push({ path, preloadComponent, ...options } as RouteConfigWithPreloadComponent);
      return builder;
    },
    addPage(path: string, component: PageComponent, options?: RouteOptions) {
      routes.push({ path, component, ...options } as RouteConfigWithComponent);
      return builder;
    },
    addRedirect(path: string, redirectTo: Redirect | RedirectFn, options?: RouteOptions) {
      routes.push({ path, redirectTo, ...options } as RouteConfigWithRedirect);
      return builder;
    },
    addChildren(path: string, fn: (b: RouterBuilder) => RouterBuilder, options?: ChildrenOptions) {
      const childrenRoutes: RouteConfig[] = [];
      const childBuilder = createBuilder(childrenRoutes);
      fn(childBuilder);
      routes.push({ path, children: childrenRoutes, ...options } as RouteConfigWithChildren);
      return builder;
    },
  };
  return builder as unknown as RouterBuilder<TPaths>;
};

/**
 * Describe a route tree. The returned config is branded with the union of every
 * registered path, so `createRouter(config)` can type its navigation methods.
 *
 * @example
 * const routes = createRouterConfig((r) =>
 *   r.addPage("/home", HomePage)
 *    .addChildren("/user", (u) => u.addPage("/:id", UserPage)),
 * );
 */
export const createRouterConfig = <B extends RouterBuilder<any>>(
  fn: (builder: RouterBuilder) => B,
): RouterConfig<B extends RouterBuilder<infer P> ? P : never> => {
  const routes: RouteConfig[] = [];
  const builder = createBuilder(routes);
  fn(builder);
  return routes as RouterConfig<B extends RouterBuilder<infer P> ? P : never>;
};

/** Identity helper that types a guard function. */
export const createGuard = (fn: Guard): Guard => fn;

/** Identity helper that types a resolver function. */
export const createResolver = <T>(fn: Resolver<T>): Resolver<T> => fn;

/** Identity helper that types a redirect value or function. */
export const createRedirect = (redirect: Redirect | RedirectFn): Redirect | RedirectFn => redirect;
