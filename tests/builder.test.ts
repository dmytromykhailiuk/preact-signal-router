import { describe, expect, it, vi } from "vitest";
import { createGuard, createRedirect, createResolver, createRouterConfig } from "../src/index";
import type {
  RouteConfigWithChildren,
  RouteConfigWithComponent,
  RouteConfigWithRedirect,
} from "../src/index";

const A = () => null;
const B = () => null;

describe("createRouterConfig", () => {
  it("produces a flat list of route configs in order", () => {
    const routes = createRouterConfig((r) =>
      r.addPage("/a", A).addPage("/b", B).addRedirect("**", "/a"),
    );
    expect(routes).toHaveLength(3);
    expect((routes[0] as RouteConfigWithComponent).path).toBe("/a");
    expect((routes[0] as RouteConfigWithComponent).component).toBe(A);
    expect((routes[2] as RouteConfigWithRedirect).redirectTo).toBe("/a");
  });

  it("nests children under addChildren", () => {
    const routes = createRouterConfig((r) =>
      r.addChildren("/user", (u) => u.addPage("/:id", A).addPage("/settings", B)),
    );
    const group = routes[0] as RouteConfigWithChildren;
    expect(group.path).toBe("/user");
    expect(group.children).toHaveLength(2);
    expect((group.children[0] as RouteConfigWithComponent).path).toBe("/:id");
  });

  it("carries per-route options (guards, data, resolvers)", () => {
    const guard = createGuard(() => true);
    const resolver = createResolver(() => 1);
    const routes = createRouterConfig((r) =>
      r.addPage("/a", A, {
        canActivate: [guard],
        data: { title: "A" },
        resolve: { n: resolver },
      }),
    );
    const route = routes[0] as RouteConfigWithComponent;
    expect(route.canActivate).toEqual([guard]);
    expect(route.data).toEqual({ title: "A" });
    expect(route.resolve?.n).toBe(resolver);
  });

  it("stores lazy and preload loaders without invoking them", () => {
    const lazy = vi.fn(async () => A);
    const preload = vi.fn(async () => B);
    createRouterConfig((r) => r.addLazyPage("/l", lazy).addPreloadPage("/p", preload));
    // createRouterConfig only records config; nothing is loaded yet.
    expect(lazy).not.toHaveBeenCalled();
    expect(preload).not.toHaveBeenCalled();
  });
});

describe("authoring identity helpers", () => {
  it("return the same reference", () => {
    const g = () => true;
    const rz = () => 1;
    expect(createGuard(g)).toBe(g);
    expect(createResolver(rz)).toBe(rz);
    expect(createRedirect("/x")).toBe("/x");
  });
});
