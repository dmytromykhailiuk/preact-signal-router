import { beforeEach, describe, expect, it, vi } from "vitest";
import { createResolver, createRouter, createRouterConfig } from "../src/index";

const A = () => null;
const B = () => null;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("resolvers", () => {
  it("merges resolved values into the snapshot data", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/a", A, {
          data: { static: 1 },
          resolve: {
            user: createResolver(async () => ({ name: "Ada" })),
            count: createResolver(() => 7),
          },
        }),
      ),
    );
    await router.navigateForward("/a");
    expect(router.snapshot$.value?.data).toEqual({
      static: 1,
      user: { name: "Ada" },
      count: 7,
    });
  });

  it("receives the navigation context (to.params)", async () => {
    const spy = vi.fn((ctx: { to: { params: Record<string, string> } }) => ctx.to.params.id);
    const router = createRouter(
      createRouterConfig((r) =>
        r.addChildren("/event", (e) =>
          e.addPage("/:id", A, { resolve: { id: createResolver(spy) } }),
        ),
      ),
    );
    await router.navigateForward(router.path("/event/:id", { id: "99" }));
    expect(router.snapshot$.value?.data.id).toBe("99");
  });

  it("does not commit stale resolver output when superseded", async () => {
    let release!: () => void;
    const gate = new Promise<void>((res) => {
      release = res;
    });
    const router = createRouter(
      createRouterConfig((r) =>
        r
          .addPage("/a", A, {
            resolve: {
              slow: createResolver(async () => {
                await gate;
                return "stale";
              }),
            },
          })
          .addPage("/b", B),
      ),
    );

    const first = router.navigateForward("/a");
    await router.navigateForward("/b");
    release();
    await first;

    expect(router.component$.value).toBe(B);
    expect(router.snapshot$.value?.data.slow).toBeUndefined();
  });
});
