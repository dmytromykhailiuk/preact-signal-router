/**
 * Type-level contract for strictly-typed navigation. This file is checked by
 * `tsc --noEmit` (via `npm run typecheck`), not executed by Vitest. Each
 * `@ts-expect-error` must trigger an error or the typecheck fails.
 */

import { createRouter, createRouterConfig } from "../src/index";
import type { ExtractParams, NoParamPaths } from "../src/index";

const Page = () => null;

function _contract() {
  const routes = createRouterConfig((r) =>
    r
      .addPage("/home", Page)
      .addChildren("/event", (e) =>
        e
          .addPage("/:id", Page)
          .addPage("/list", Page)
          .addChildren("/:id/step", (s) => s.addPage("/:sid", Page)),
      )
      .addRedirect("**", "/home"),
  );

  const router = createRouter(routes, { animations: true });

  // ── allowed ──────────────────────────────────────────────
  router.navigateForward("/home");
  router.navigateForward("/event/list");
  router.navigateForward(router.path("/event/:id", { id: "42" }));
  router.navigateForward(router.path("/event/:id/step/:sid", { id: "1", sid: "2" }));
  router.navigateBack();
  router.navigateBack("/home");
  router.navigateRoot("/event/list");
  // static path may take an optional query object through path()
  router.navigateForward(router.path("/home", { tab: "x" }));

  // ── rejected ─────────────────────────────────────────────
  // @ts-expect-error unknown path
  router.navigateForward("/nope");
  // @ts-expect-error a param path may not be passed as a bare string
  router.navigateForward("/event/42");
  // @ts-expect-error missing required param
  router.path("/event/:id", {});
  // @ts-expect-error wrong param name
  router.path("/event/:id", { wrong: "x" });
  // @ts-expect-error wildcard is not navigable
  router.navigateForward("**");
  // @ts-expect-error unknown pattern to path()
  router.path("/event/:id/nope", { id: "1" });
}

// ── standalone type utilities ──────────────────────────────
type P1 = ExtractParams<"/event/:id">;
const _p1: P1 = { id: "1" };
type P2 = ExtractParams<"/event/:id/step/:sid">;
const _p2: P2 = { id: "1", sid: "2" };
type Statics = NoParamPaths<"/home" | "/event/:id" | "**">;
const _s: Statics = "/home";

// @ts-expect-error "/event/:id" is not a static (param-free) path
const _sBad: Statics = "/event/:id";

void _p1;
void _p2;
void _s;
void _sBad;
