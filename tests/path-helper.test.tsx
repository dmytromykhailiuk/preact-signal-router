import { beforeEach, describe, expect, it } from "vitest";
import { createRouter, createRouterConfig } from "../src/index";

const Home = () => null;
const Event = () => null;
const Exact = () => null;
const CatchAll = () => null;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("router.path()", () => {
  const router = createRouter(
    createRouterConfig((r) =>
      r.addPage("/home", Home).addChildren("/event", (e) => e.addPage("/:id", Event)),
    ),
  );

  it("substitutes params", () => {
    expect(router.path("/event/:id", { id: "42" })).toBe("/event/42");
  });

  it("appends a query for a param route", () => {
    expect(router.path("/event/:id", { id: "42" }, { tab: "guide" })).toBe("/event/42?tab=guide");
  });

  it("treats the second arg as query for a param-free route", () => {
    expect(router.path("/home", { ref: "email" })).toBe("/home?ref=email");
  });

  it("url-encodes param values", () => {
    expect(router.path("/event/:id", { id: "a b/c" })).toBe("/event/a%20b%2Fc");
  });

  it("navigates and captures params + query from a built path", async () => {
    await router.navigateForward(router.path("/event/:id", { id: "7" }, { tab: "x" }));
    expect(router.snapshot$.value?.params).toEqual({ id: "7" });
    expect(router.snapshot$.value?.query).toEqual({ tab: "x" });
  });
});

describe("pathMatch: full", () => {
  it("only matches an exact segment count", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/exact", Exact, { pathMatch: "full" }).addRedirect("**", "/exact"),
      ),
    );
    await router.navigateForward("/exact");
    expect(router.component$.value).toBe(Exact);

    // "/exact/extra" should NOT match the full-match route; falls through to **.
    await router.navigateForward("/exact/extra" as never);
    expect(router.snapshot$.value?.path).toBe("/exact");
  });

  it("prefix (default) matches trailing segments", async () => {
    const router = createRouter(createRouterConfig((r) => r.addPage("/section", CatchAll)));
    await router.navigateForward("/section/anything" as never);
    expect(router.component$.value).toBe(CatchAll);
  });
});
