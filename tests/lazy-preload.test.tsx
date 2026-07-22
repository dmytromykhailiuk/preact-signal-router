import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRouter, createRouterConfig } from "../src/index";

const Lazy = () => null;
const Preloaded = () => null;
const Home = () => null;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("lazy routes", () => {
  it("loads the component only when the route activates", async () => {
    const loader = vi.fn(async () => Lazy);
    const router = createRouter(
      createRouterConfig((r) => r.addPage("/home", Home).addLazyPage("/lazy", loader)),
    );

    await router.navigateForward("/home");
    expect(loader).not.toHaveBeenCalled();

    await router.navigateForward("/lazy");
    expect(loader).toHaveBeenCalledTimes(1);
    expect(router.component$.value).toBe(Lazy);
  });
});

describe("preload routes", () => {
  it("starts importing immediately at router creation", async () => {
    const loader = vi.fn(async () => Preloaded);
    const router = createRouter(
      createRouterConfig((r) => r.addPage("/home", Home).addPreloadPage("/p", loader)),
    );

    // Import kicked off eagerly, before any navigation.
    expect(loader).toHaveBeenCalledTimes(1);

    await router.navigateForward("/p");
    expect(router.component$.value).toBe(Preloaded);
    // Reused the memoized promise — not imported twice.
    expect(loader).toHaveBeenCalledTimes(1);
  });
});
