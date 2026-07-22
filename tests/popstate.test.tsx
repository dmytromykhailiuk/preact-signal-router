import { beforeEach, describe, expect, it } from "vitest";
import { createRouter, createRouterConfig } from "../src/index";

const A = () => null;
const B = () => null;

const config = () => createRouterConfig((r) => r.addPage("/a", A).addPage("/b", B));

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("popstate integration", () => {
  it("re-navigates when the browser back button fires popstate", async () => {
    const router = createRouter(config());
    const cleanup = router.register();
    await router.navigateForward("/a");
    await router.navigateForward("/b");
    expect(router.snapshot$.value?.path).toBe("/b");

    // Simulate the browser moving back to /a.
    window.history.replaceState(null, "", "/a");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await Promise.resolve();

    expect(router.snapshot$.value?.path).toBe("/a");
    expect(router.component$.value).toBe(A);
    expect(router.direction$.value).toBe("back");
    cleanup();
  });

  it("register performs the initial navigation from the current URL", async () => {
    window.history.replaceState(null, "", "/b");
    const router = createRouter(config());
    const cleanup = router.register();
    await Promise.resolve();
    expect(router.snapshot$.value?.path).toBe("/b");
    expect(router.component$.value).toBe(B);
    cleanup();
  });

  it("disableBackNavigation traps the back button", async () => {
    const router = createRouter(config());
    const cleanup = router.register();
    await router.navigateForward("/a");
    await router.navigateForward("/b", { disableBackNavigation: true });

    window.history.replaceState(null, "", "/a");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await Promise.resolve();

    // Navigation was blocked; we stay on /b.
    expect(router.snapshot$.value?.path).toBe("/b");
    cleanup();
  });
});
