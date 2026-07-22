import { beforeEach, describe, expect, it } from "vitest";
import { createRouter, createRouterConfig } from "../src/index";

const Home = () => null;
const Guest = () => null;

const routes = () => createRouterConfig((r) => r.addPage("/home", Home).addPage("/guest", Guest));

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("base-path deployment", () => {
  it("writes the base-prefixed URL to the browser", async () => {
    const router = createRouter(routes(), { base: "/web" });
    await router.navigateForward("/home");
    expect(window.location.pathname).toBe("/web/home");
    // the snapshot path stays app-relative
    expect(router.snapshot$.value?.path).toBe("/home");
  });

  it("strips the base from an incoming full URL", async () => {
    window.history.replaceState(null, "", "/web/guest");
    const router = createRouter(routes(), { base: "/web" });
    const cleanup = router.register(); // reads the current browser URL
    // let the initial navigation settle
    await Promise.resolve();
    expect(router.snapshot$.value?.path).toBe("/guest");
    expect(router.component$.value).toBe(Guest);
    cleanup();
  });

  it("round-trips forward then back under a base path", async () => {
    const router = createRouter(routes(), { base: "/web" });
    await router.navigateForward("/home");
    await router.navigateForward("/guest");
    expect(window.location.pathname).toBe("/web/guest");
    await router.navigateBack();
    expect(window.location.pathname).toBe("/web/home");
    expect(router.snapshot$.value?.path).toBe("/home");
  });
});
