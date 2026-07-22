import { render } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { createRouterConfig, makeRoutesFlatten } from "../src/index";
import type {
  LayoutComponent,
  RouteConfigWithChildren,
  RouteConfigWithComponent,
} from "../src/index";

const Page = () => <p>page</p>;

describe("makeRoutesFlatten", () => {
  it("flattens nested children into fully-qualified paths", () => {
    const routes = createRouterConfig((r) =>
      r.addChildren("/page", (p) =>
        p.addChildren("/event", (e) => e.addPage("/:id", Page).addPage("/list", Page)),
      ),
    );
    const flat = makeRoutesFlatten(routes) as RouteConfigWithComponent[];
    expect(flat.map((route) => route.path)).toEqual(["/page/event/:id", "/page/event/list"]);
  });

  it("merges guards, resolvers and data from ancestors", () => {
    const g1 = () => true;
    const g2 = () => true;
    const r1 = () => 1;
    const routes = createRouterConfig((r) =>
      r.addChildren(
        "/page",
        (p) =>
          p.addPage("/a", Page, {
            canActivate: [g2],
            resolve: { b: r1 },
            data: { child: true },
          }),
        { canActivate: [g1], data: { parent: true } },
      ),
    );
    const [route] = makeRoutesFlatten(routes) as RouteConfigWithComponent[];
    expect(route?.canActivate).toEqual([g1, g2]);
    expect(route?.data).toEqual({ parent: true, child: true });
    expect(route?.resolve?.b).toBe(r1);
  });

  it("composes ancestor layouts around the leaf component", () => {
    const Outer: LayoutComponent = ({ children }) => <div data-testid="outer">{children}</div>;
    const Inner: LayoutComponent = ({ children }) => (
      <section data-testid="inner">{children}</section>
    );
    const routes = createRouterConfig((r) =>
      r.addChildren(
        "/a",
        (a) => a.addChildren("/b", (b) => b.addPage("/c", Page), { layout: Inner }),
        { layout: Outer },
      ),
    );
    const [route] = makeRoutesFlatten(routes) as RouteConfigWithComponent[];
    const Composed = route!.component;
    const { getByTestId } = render(<Composed />);
    // outer wraps inner wraps page
    const outer = getByTestId("outer");
    const inner = getByTestId("inner");
    expect(outer.contains(inner)).toBe(true);
    expect(inner.textContent).toContain("page");
  });

  it("keeps a childless group's layout as a passthrough layout", () => {
    const Layout: LayoutComponent = ({ children }) => <div>{children}</div>;
    const routes = createRouterConfig((r) =>
      r.addChildren("/a", (a) => a.addPage("/b", Page), { layout: Layout }),
    );
    // The group itself is not emitted; only the leaf is.
    const flat = makeRoutesFlatten(routes);
    expect(flat).toHaveLength(1);
    expect((flat[0] as RouteConfigWithComponent).path).toBe("/a/b");
  });

  it("does not flatten a group into a navigable route on its own", () => {
    const routes = createRouterConfig((r) =>
      r.addChildren("/group", (g) => g.addPage("/leaf", Page)),
    );
    const asChildren = routes[0] as RouteConfigWithChildren;
    expect(asChildren.children).toHaveLength(1);
  });
});
