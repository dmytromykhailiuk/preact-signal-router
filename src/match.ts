/**
 * Pure path-matching utilities. No signals, no DOM — safe to unit-test in
 * isolation and safe to run on the server.
 */

import type { MatchResult, MatchStrategy, RouteParams } from "./types";

/**
 * Join path fragments into a single slash-separated path, collapsing extra
 * slashes and dropping empty fragments. Never returns a leading/trailing slash.
 *
 * @example joinPaths("/page/", "/event", "42") // "page/event/42"
 */
export const joinPaths = (...paths: string[]): string =>
  paths
    .map((p) => p.replace(/^\/|\/$/g, ""))
    .filter(Boolean)
    .join("/");

/** Ensure a path starts with exactly one leading slash. */
export const addSlash = (path: string): string => (path.startsWith("/") ? path : `/${path}`);

/** Merge a base path and a child path into a single absolute path. */
export const mergePath = (base: string, route: string): string => addSlash(joinPaths(base, route));

/**
 * Split a URL into its path and parsed query object.
 *
 * @example parseUrl("/event/42?tab=guide") // { base: "/event/42", query: { tab: "guide" } }
 */
export const parseUrl = (path: string): { base: string; query: RouteParams } => {
  const [base = "", search] = path.split("?");
  const query = Object.fromEntries(new URLSearchParams(search));
  return { base, query };
};

/**
 * Match a concrete `path` against a route `scheme`.
 *
 * - `:name` segments capture a param.
 * - `**` matches the rest of the path (a catch-all), including a bare `**`.
 * - `pathMatch: "full"` additionally requires equal segment counts.
 *
 * @example matchPath("/event/:id", "/event/42") // { isMatch: true, params: { id: "42" } }
 */
export function matchPath<T extends string>(
  scheme: T,
  path: string,
  pathMatch: MatchStrategy = "prefix",
): MatchResult {
  if (scheme === "**") {
    return { isMatch: true, params: {} };
  }

  const schemeSegments = scheme.split("/").filter(Boolean);
  const pathSegments = path.split("/").filter(Boolean);

  const params: RouteParams = {};

  for (let i = 0; i < schemeSegments.length; i++) {
    const schemeSeg = schemeSegments[i] as string;
    const pathSeg = pathSegments[i];

    if (schemeSeg === "**") {
      return { isMatch: true, params };
    }

    if (pathSeg === undefined) {
      return { isMatch: false };
    }

    if (schemeSeg.startsWith(":")) {
      const paramName = schemeSeg.slice(1);
      params[paramName] = pathSeg;
      continue;
    }

    if (schemeSeg !== pathSeg) {
      return { isMatch: false };
    }
  }

  if (pathMatch === "full" && pathSegments.length !== schemeSegments.length) {
    return { isMatch: false };
  }

  return { isMatch: true, params };
}
