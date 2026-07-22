/**
 * The router instance: an exportable object of read-only signals plus the
 * ion-style navigation methods (`navigateForward` / `navigateBack` /
 * `navigateRoot`) and a typed `path()` URL builder.
 *
 * Internally a single private `navigate()` drives the pipeline —
 * canDeactivate → canActivate → resolvers → redirect → component load → commit —
 * and aborts in flight when a newer navigation supersedes it.
 */

import { type ReadonlySignal, batch, signal } from "@preact/signals";
import { resolveAnimations } from "./animations";
import { makeRoutesFlatten } from "./flatten";
import { addSlash, matchPath, mergePath, parseUrl } from "./match";
import type {
  Guard,
  NavDirection,
  NavigateOptions,
  NavigateTarget,
  PageComponent,
  PathFn,
  Redirect,
  RedirectFn,
  RedirectObject,
  RouteConfig,
  RouteConfigWithComponent,
  RouteConfigWithLazyComponent,
  RouteConfigWithPreloadComponent,
  RouteConfigWithRedirect,
  RouteParams,
  RouteSnapshot,
  RouterConfig,
  RouterInstance,
  RouterOptions,
} from "./types";

type StackOp = "push" | "replace" | "reset" | "pop";

const matchRoute = (
  routes: RouteConfig[],
  path: string,
): { route: RouteConfig; params: RouteParams } | null => {
  for (const route of routes) {
    const match = matchPath(route.path, path, route.pathMatch || "prefix");
    if (match.isMatch) {
      return { route, params: match.params };
    }
  }
  return null;
};

/** Shallow-equal two query-param maps. */
const sameQuery = (a: RouteParams, b: RouteParams): boolean => {
  const aKeys = Object.keys(a);
  if (aKeys.length !== Object.keys(b).length) return false;
  return aKeys.every((k) => a[k] === b[k]);
};

/** Build a URL string from a pattern, substituting `:params` and query. */
const buildPath = (pattern: string, ...args: any[]): string => {
  const hasParams = pattern.includes(":");
  const params: RouteParams = hasParams ? args[0] || {} : {};
  const query: RouteParams | undefined = hasParams ? args[1] : args[0];

  let url = pattern.replace(/:([^/]+)/g, (_, name: string) =>
    encodeURIComponent(params[name] ?? `:${name}`),
  );

  if (query && Object.keys(query).length > 0) {
    url += `?${new URLSearchParams(query).toString()}`;
  }
  return url;
};

/**
 * Create a router instance from a config. Pass a {@link RouterConfig} produced
 * by `createRouterConfig` to get strictly-typed navigation.
 *
 * @example
 * const router = createRouter(routes, { base: "/web", animations: true });
 */
export const createRouter = <TPaths extends string = string>(
  routes: RouterConfig<TPaths> | RouteConfig[],
  options: RouterOptions = {},
): RouterInstance<TPaths> => {
  const base = options.base ?? "";
  const animations = resolveAnimations(options.animations);

  const snapshot$ = signal<RouteSnapshot | null>(null);
  const component$ = signal<PageComponent | null>(null);
  const pending$ = signal(false);
  const direction$ = signal<NavDirection | null>(null);
  const navId$ = signal(0);

  const flattenedRoutes = makeRoutesFlatten(routes as RouteConfig[]);

  // Preload routes start importing immediately and memoize the result so the
  // component is (often) already available by the time the route activates.
  for (const route of flattenedRoutes) {
    const preload = (route as RouteConfigWithPreloadComponent).preloadComponent;
    if (preload) {
      const loaded = preload();
      (route as RouteConfigWithPreloadComponent).preloadComponent = () => loaded;
    }
  }

  /** Stack of app-relative clean URLs (path + query). Powers `navigateBack()`. */
  let stack: string[] = [];
  let activeRouteConfig: RouteConfig | null = null;
  let abortCtrl: AbortController | null = null;
  let installed = false;
  let disableBackNavigation = false;

  const commitBrowserUrl = (cleanUrl: string, replace: boolean) => {
    if (typeof window === "undefined") return;
    const browserUrl = mergePath(base, cleanUrl);
    if (window.location.pathname + window.location.search !== browserUrl) {
      if (replace) {
        window.history.replaceState(null, "", browserUrl);
      } else {
        window.history.pushState(null, "", browserUrl);
      }
      try {
        window.scrollTo(0, 0);
      } catch {
        // jsdom / non-browser environments don't implement scrollTo — ignore.
      }
    }
  };

  const updateStack = (cleanUrl: string, stackOp: StackOp) => {
    switch (stackOp) {
      case "reset":
        stack = [cleanUrl];
        break;
      case "replace":
        if (stack.length === 0) stack.push(cleanUrl);
        else stack[stack.length - 1] = cleanUrl;
        break;
      case "pop":
        if (stack.length > 1) stack.pop();
        else stack = [cleanUrl];
        break;
      default:
        stack.push(cleanUrl);
    }
  };

  const navigate = async (
    fullUrl: string,
    navOptions: NavigateOptions = {},
    direction: NavDirection | null = null,
    stackOp: StackOp = "push",
  ): Promise<void> => {
    const cleanUrl = fullUrl.startsWith(base) ? fullUrl.slice(base.length) || "/" : fullUrl;
    const { base: path, query } = parseUrl(cleanUrl);

    // Same-URL navigation is a no-op: the active route already matches this path
    // and query, so there is nothing to re-run, re-render or re-animate — `navId$`
    // stays put. (Matches Angular's `onSameUrlNavigation: "ignore"` and Ionic's
    // duplicate-view guard.) Returning here also means we neither abort an
    // in-flight navigation nor touch history.
    const active = snapshot$.peek();
    if (active && active.path === path && sameQuery(active.query, query)) {
      return;
    }

    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();
    disableBackNavigation = navOptions.disableBackNavigation || false;
    const { signal: abortSignal } = abortCtrl;

    const match = matchRoute(flattenedRoutes, addSlash(path));

    if (!match) {
      console.warn("Route not found:", path);
      return;
    }

    pending$.value = true;

    try {
      const prev = snapshot$.peek();

      const nextTemp: RouteSnapshot = {
        path,
        params: match.params,
        query,
        data: { ...(match.route.data || {}), ...(navOptions.data || {}) },
      };

      const ctx = { from: prev, to: nextTemp, signal: abortSignal };

      const processGuards = async (guards: Guard[]): Promise<boolean> => {
        for (const guard of guards) {
          const result = await guard(ctx);
          if (abortSignal.aborted) return false;
          if (result === false) return false;
          if (result === true) continue;

          const redirect = result as Redirect;
          const isString = typeof redirect === "string";
          navigate(
            isString ? redirect : (redirect as RedirectObject).redirectTo,
            {
              data: isString ? undefined : (redirect as RedirectObject).data,
              replace: isString ? undefined : (redirect as RedirectObject).replace,
            },
            direction,
            "replace",
          );
          return false;
        }
        return true;
      };

      if (activeRouteConfig?.canDeactivate) {
        const canLeave = await processGuards(activeRouteConfig.canDeactivate);
        if (!canLeave) return;
        if (abortSignal.aborted) return;
      }

      if (match.route.canActivate) {
        const canEnter = await processGuards(match.route.canActivate);
        if (!canEnter) return;
        if (abortSignal.aborted) return;
      }

      if (match.route.resolve) {
        const keys = Object.keys(match.route.resolve);
        const values = await Promise.all(keys.map((k) => match.route.resolve![k]!(ctx)));
        if (abortSignal.aborted) return;
        keys.forEach((key, i) => {
          nextTemp.data[key] = values[i];
        });
      }

      const redirectTo = (match.route as RouteConfigWithRedirect).redirectTo;
      if (redirectTo) {
        const redirect =
          typeof redirectTo === "function"
            ? await (redirectTo as RedirectFn)(ctx)
            : (redirectTo as string);
        if (abortSignal.aborted) return;

        const isString = typeof redirect === "string";
        return navigate(
          isString ? redirect : (redirect as RedirectObject).redirectTo,
          {
            data: isString ? undefined : (redirect as RedirectObject).data,
            replace: isString ? navOptions.replace : (redirect as RedirectObject).replace,
          },
          direction,
          "replace",
        );
      }

      let loadedComponent: PageComponent | null = null;

      if ((match.route as RouteConfigWithComponent).component) {
        loadedComponent = (match.route as RouteConfigWithComponent).component;
      } else if ((match.route as RouteConfigWithLazyComponent).lazyComponent) {
        loadedComponent = await (match.route as RouteConfigWithLazyComponent).lazyComponent();
        if (abortSignal.aborted) return;
      } else if ((match.route as RouteConfigWithPreloadComponent).preloadComponent) {
        loadedComponent = await (match.route as RouteConfigWithPreloadComponent).preloadComponent();
        if (abortSignal.aborted) return;
      }

      const replaceUrl =
        navOptions.replace || stackOp === "replace" || stackOp === "reset" || stackOp === "pop";

      batch(() => {
        snapshot$.value = nextTemp;
        component$.value = loadedComponent;
        direction$.value =
          navOptions.animation === false ? null : navOptions.animation || direction;
        activeRouteConfig = match.route;
        commitBrowserUrl(cleanUrl, replaceUrl);
        updateStack(cleanUrl, stackOp);
        navId$.value++;
      });
    } catch (e) {
      if (!abortSignal.aborted) console.error(e);
    } finally {
      if (!abortSignal.aborted) {
        pending$.value = false;
        abortCtrl = null;
      }
    }
  };

  const navigateForward = (to: NavigateTarget<TPaths>, opts?: NavigateOptions) =>
    navigate(String(to), opts, "forward", "push");

  const navigateRoot = (to: NavigateTarget<TPaths>, opts?: NavigateOptions) =>
    navigate(String(to), opts, "root", "reset");

  const navigateBack = (to?: NavigateTarget<TPaths>, opts?: NavigateOptions) => {
    if (to !== undefined) return navigate(String(to), opts, "back", "replace");
    if (stack.length > 1) return navigate(stack[stack.length - 2] as string, opts, "back", "pop");
    return Promise.resolve();
  };

  const path = ((pattern: string, ...args: any[]) => buildPath(pattern, ...args)) as PathFn<TPaths>;

  const register = () => {
    if (installed || typeof window === "undefined") return () => {};
    const onPop = () => {
      if (disableBackNavigation) {
        const queryParams = snapshot$.peek()?.query;
        const queryString =
          queryParams && Object.keys(queryParams).length
            ? `?${new URLSearchParams(queryParams).toString()}`
            : "";
        window.history.pushState(
          null,
          "",
          window.location.origin + mergePath(base, snapshot$.peek()?.path || "") + queryString,
        );
        return;
      }
      const current = window.location.pathname + window.location.search;
      const cleanCurrent = current.startsWith(base) ? current.slice(base.length) || "/" : current;
      const isBackToPrev = stack.length > 1 && stack[stack.length - 2] === cleanCurrent;
      navigate(current, {}, "back", isBackToPrev ? "pop" : "replace");
    };
    window.addEventListener("popstate", onPop);
    // Initial navigation: no animation, seed the stack.
    navigate(window.location.pathname + window.location.search, {}, null, "reset");
    installed = true;
    return () => {
      window.removeEventListener("popstate", onPop);
      installed = false;
    };
  };

  return {
    snapshot$: snapshot$ as ReadonlySignal<RouteSnapshot | null>,
    component$: component$ as ReadonlySignal<PageComponent | null>,
    pending$: pending$ as ReadonlySignal<boolean>,
    direction$: direction$ as ReadonlySignal<NavDirection | null>,
    navId$: navId$ as ReadonlySignal<number>,
    animations,
    navigateForward,
    navigateBack,
    navigateRoot,
    path,
    register,
  };
};
