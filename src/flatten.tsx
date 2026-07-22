/**
 * Flatten a nested route tree into a flat list of fully-qualified routes.
 *
 * Flattening merges each parent into its children: paths are concatenated,
 * guards/resolvers/data are combined, and `layout` components are composed so a
 * child page ends up wrapped in every ancestor layout.
 */

import { addSlash, mergePath } from "./match";
import type {
  RouteConfig,
  RouteConfigWithChildren,
  RouteConfigWithComponent,
  RouteConfigWithLazyComponent,
  RouteConfigWithPreloadComponent,
  RouteConfigWithRedirect,
} from "./types";

/** Compose a parent route with one child route into a single merged route. */
export const mergeRoutes = (base: RouteConfig, route: RouteConfig): RouteConfig => {
  const BaseLayout = (base as RouteConfigWithChildren).layout;
  let Page = (route as RouteConfigWithComponent).component;
  let LazyPage = (route as RouteConfigWithLazyComponent).lazyComponent;
  let PreloadPage = (route as RouteConfigWithPreloadComponent).preloadComponent;
  let Layout = (route as RouteConfigWithChildren).layout;
  const withoutPage = !Page && !LazyPage && !PreloadPage;

  if (BaseLayout && Page) {
    const Inner = Page;
    Page = () => (
      <BaseLayout>
        <Inner />
      </BaseLayout>
    );
  }

  if (BaseLayout && LazyPage) {
    const OriginalLazyPage = LazyPage;
    LazyPage = async () => {
      const LoadedPage = await OriginalLazyPage();
      return () => (
        <BaseLayout>
          <LoadedPage />
        </BaseLayout>
      );
    };
  }

  if (BaseLayout && PreloadPage) {
    const OriginalPreloadPage = PreloadPage;
    // The eager import is kicked off centrally in `createRouter`; here we only
    // compose the layout around the loaded page.
    PreloadPage = async () => {
      const LoadedPage = await OriginalPreloadPage();
      return () => (
        <BaseLayout>
          <LoadedPage />
        </BaseLayout>
      );
    };
  }

  if (BaseLayout && Layout) {
    const NestedLayout = Layout;
    Layout = ({ children }) => (
      <BaseLayout>
        <NestedLayout>{children}</NestedLayout>
      </BaseLayout>
    );
  }

  if (withoutPage && !Layout && BaseLayout) {
    Layout = BaseLayout;
  }

  return {
    ...(Page ? { component: Page } : {}),
    ...(LazyPage ? { lazyComponent: LazyPage } : {}),
    ...(PreloadPage ? { preloadComponent: PreloadPage } : {}),
    ...(Layout && withoutPage ? { layout: Layout } : {}),
    ...((route as RouteConfigWithRedirect).redirectTo
      ? { redirectTo: (route as RouteConfigWithRedirect).redirectTo }
      : {}),
    canActivate: [...(base.canActivate || []), ...(route.canActivate || [])],
    canDeactivate: [...(base.canDeactivate || []), ...(route.canDeactivate || [])],
    resolve: { ...(base.resolve || {}), ...(route.resolve || {}) },
    data: { ...(base.data || {}), ...(route.data || {}) },
    ...(route.pathMatch ? { pathMatch: route.pathMatch } : {}),
    path: mergePath(base.path, route.path),
  } as RouteConfig;
};

/** Recursively flatten a nested route tree into fully-qualified leaf routes. */
export const makeRoutesFlatten = (routes: RouteConfig[], base?: RouteConfig): RouteConfig[] =>
  routes.reduce((acc, route) => {
    const mergedRoute = base ? mergeRoutes(base, route) : { ...route, path: addSlash(route.path) };

    if ((route as RouteConfigWithChildren).children) {
      acc.push(...makeRoutesFlatten((route as RouteConfigWithChildren).children, mergedRoute));
    } else {
      acc.push(mergedRoute);
    }
    return acc;
  }, [] as RouteConfig[]);
