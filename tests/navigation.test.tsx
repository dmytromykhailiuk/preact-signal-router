import { beforeEach, describe, expect, it } from "vitest";
import { createRouter, createRouterConfig } from "../src/index";

const Home = () => null;
const Guest = () => null;
const Event = () => null;

const makeRoutes = () =>
  createRouterConfig((r) =>
    r
      .addPage("/home", Home)
      .addPage("/guest", Guest)
      .addChildren("/event", (e) => e.addPage("/:id", Event)),
  );

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("navigateForward", () => {
  it("commits snapshot, component, url and increments navId", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home");

    expect(router.snapshot$.value?.path).toBe("/home");
    expect(router.component$.value).toBe(Home);
    expect(router.direction$.value).toBe("forward");
    expect(router.navId$.value).toBe(1);
    expect(window.location.pathname).toBe("/home");
    expect(router.pending$.value).toBe(false);
  });

  it("navigates to a param route via the typed path() helper", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward(router.path("/event/:id", { id: "42" }));
    expect(router.snapshot$.value?.path).toBe("/event/42");
    expect(router.snapshot$.value?.params).toEqual({ id: "42" });
    expect(router.component$.value).toBe(Event);
  });

  it("passes navigation data through to the snapshot", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home", { data: { from: "test" } });
    expect(router.snapshot$.value?.data).toMatchObject({ from: "test" });
  });

  it("pushes a new history entry per forward navigation", async () => {
    const router = createRouter(makeRoutes());
    const start = window.history.length;
    await router.navigateForward("/home");
    await router.navigateForward("/guest");
    expect(window.history.length).toBe(start + 2);
  });
});

describe("navigateBack", () => {
  it("with no target pops to the previous stack entry", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home");
    await router.navigateForward("/guest");
    await router.navigateBack();

    expect(router.snapshot$.value?.path).toBe("/home");
    expect(router.component$.value).toBe(Home);
    expect(router.direction$.value).toBe("back");
  });

  it("with a target navigates there with a back animation", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home");
    await router.navigateBack("/guest");
    expect(router.snapshot$.value?.path).toBe("/guest");
    expect(router.direction$.value).toBe("back");
  });

  it("is a no-op at the root of the stack", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home");
    await router.navigateBack();
    expect(router.snapshot$.value?.path).toBe("/home");
  });
});

describe("navigateRoot", () => {
  it("resets the stack so a subsequent back is a no-op", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home");
    await router.navigateForward("/guest");
    await router.navigateRoot("/home");

    expect(router.direction$.value).toBe("root");
    await router.navigateBack();
    // stack was reset to just /home, so back does nothing.
    expect(router.snapshot$.value?.path).toBe("/home");
  });
});

describe("animation override", () => {
  it("animation:false suppresses direction on a navigation", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home", { animation: false });
    expect(router.direction$.value).toBeNull();
  });
});

describe("same-URL navigation", () => {
  it("navigating to the active path is a no-op — navId and snapshot are untouched", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home");
    const navId = router.navId$.value;
    const snap = router.snapshot$.value;

    await router.navigateForward("/home");
    await router.navigateForward("/home");

    expect(router.navId$.value).toBe(navId);
    expect(router.snapshot$.value).toBe(snap); // same object — never re-committed
  });

  it("re-navigating to the same param route is a no-op", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward(router.path("/event/:id", { id: "42" }));
    const navId = router.navId$.value;
    await router.navigateForward(router.path("/event/:id", { id: "42" }));
    expect(router.navId$.value).toBe(navId);
  });

  it("a different param on the same route DOES navigate (new view)", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward(router.path("/event/:id", { id: "1" }));
    const navId = router.navId$.value;
    await router.navigateForward(router.path("/event/:id", { id: "2" }));
    expect(router.navId$.value).toBe(navId + 1);
    expect(router.snapshot$.value?.params).toEqual({ id: "2" });
  });

  it("the same path with a different query DOES navigate", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/home");
    const navId = router.navId$.value;
    await router.navigateForward(router.path("/home", { tab: "2" }));
    expect(router.navId$.value).toBe(navId + 1);
    expect(router.snapshot$.value?.query).toEqual({ tab: "2" });
  });

  it("does not abort an in-flight navigation", async () => {
    let release!: () => void;
    const gate = new Promise<void>((res) => {
      release = res;
    });
    const Slow = () => null;
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/home", Home).addPage("/slow", Slow, {
          canActivate: [
            async () => {
              await gate;
              return true;
            },
          ],
        }),
      ),
    );
    await router.navigateForward("/home");
    const inflight = router.navigateForward("/slow"); // hangs on the gate
    await router.navigateForward("/home"); // same as active → no-op, must not abort /slow
    release();
    await inflight;
    expect(router.snapshot$.value?.path).toBe("/slow");
  });
});

describe("unknown routes", () => {
  it("does not commit when nothing matches", async () => {
    const router = createRouter(makeRoutes());
    await router.navigateForward("/does-not-exist" as never);
    expect(router.snapshot$.value).toBeNull();
    expect(router.component$.value).toBeNull();
  });
});
