import { act, render, waitFor } from "@testing-library/preact";
import { beforeEach, describe, expect, it } from "vitest";
import { ANIMATION_STYLE_ID } from "../src/animations";
import { RouterOutlet, createRouter, createRouterConfig } from "../src/index";

const A = () => <div data-testid="a">A</div>;
const B = () => <div data-testid="b">B</div>;

const config = () => createRouterConfig((r) => r.addPage("/a", A).addPage("/b", B));

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  document.getElementById(ANIMATION_STYLE_ID)?.remove();
});

describe("RouterOutlet without animations", () => {
  it("renders the active route component", async () => {
    const router = createRouter(config());
    const { getByTestId, queryByTestId } = render(<RouterOutlet router={router} />);
    await act(async () => {
      await router.navigateForward("/a");
    });
    expect(getByTestId("a")).toBeTruthy();

    await act(async () => {
      await router.navigateForward("/b");
    });
    expect(getByTestId("b")).toBeTruthy();
    expect(queryByTestId("a")).toBeNull();
  });
});

describe("RouterOutlet with animations", () => {
  it("injects the animation stylesheet once", async () => {
    const router = createRouter(config(), { animations: true });
    render(<RouterOutlet router={router} />);
    await act(async () => {
      await router.navigateForward("/a");
    });
    expect(document.querySelectorAll(`#${ANIMATION_STYLE_ID}`)).toHaveLength(1);
  });

  it("keeps the outgoing page mounted with a leave class during the transition", async () => {
    const router = createRouter(config(), { animations: { duration: 30 } });
    const { container, getByTestId } = render(<RouterOutlet router={router} />);

    await act(async () => {
      await router.navigateForward("/a");
    });
    expect(getByTestId("a")).toBeTruthy();

    await act(async () => {
      await router.navigateForward("/b");
    });

    // During the transition both layers coexist; the outgoing one carries the
    // forward leave class and the incoming one the enter class.
    await waitFor(() => {
      expect(container.querySelector(".psr-leave-forward")).toBeTruthy();
      expect(container.querySelector(".psr-enter-forward")).toBeTruthy();
    });
    expect(getByTestId("a")).toBeTruthy();
    expect(getByTestId("b")).toBeTruthy();

    // After the duration elapses the outgoing page is removed.
    await waitFor(
      () => {
        expect(container.querySelector('[data-testid="a"]')).toBeNull();
      },
      { timeout: 500 },
    );
    expect(getByTestId("b")).toBeTruthy();
  });

  it("still animates between two routes that render the same component", async () => {
    // Both /e/1 and /e/2 resolve to the SAME component reference, so keying the
    // transition on navId (not the component) is what keeps the animation alive.
    const Ev = () => <div data-testid="ev">ev</div>;
    const router = createRouter(
      createRouterConfig((r) => r.addChildren("/e", (e) => e.addPage("/:id", Ev))),
      { animations: { duration: 30 } },
    );
    const { container } = render(<RouterOutlet router={router} />);

    await act(async () => {
      await router.navigateForward(router.path("/e/:id", { id: "1" }));
    });
    expect(container.querySelectorAll(".psr-layer")).toHaveLength(1);

    await act(async () => {
      await router.navigateForward(router.path("/e/:id", { id: "2" }));
    });
    // A transition is in flight: two layers, outgoing carries the leave class.
    await waitFor(() => {
      expect(container.querySelectorAll(".psr-layer")).toHaveLength(2);
      expect(container.querySelector(".psr-leave-forward")).toBeTruthy();
    });
  });

  it("navigateRoot is instant by default — no transition layers", async () => {
    const router = createRouter(config(), { animations: { duration: 30 } });
    const { container, getByTestId, queryByTestId } = render(<RouterOutlet router={router} />);
    await act(async () => {
      await router.navigateForward("/a");
    });
    await act(async () => {
      await router.navigateRoot("/b");
    });
    // Instant swap: a single layer, no enter/leave animation classes, /a gone.
    await waitFor(() => {
      expect(getByTestId("b")).toBeTruthy();
      expect(queryByTestId("a")).toBeNull();
    });
    expect(container.querySelectorAll(".psr-layer")).toHaveLength(1);
    expect(container.querySelector('[class*="psr-enter"], [class*="psr-leave"]')).toBeNull();
  });

  it("navigateRoot animates when opted in via animations.root", async () => {
    const router = createRouter(config(), { animations: { duration: 30, root: {} } });
    const { container } = render(<RouterOutlet router={router} />);
    await act(async () => {
      await router.navigateForward("/a");
    });
    await act(async () => {
      await router.navigateRoot("/b");
    });
    await waitFor(() => {
      expect(container.querySelector(".psr-leave-root")).toBeTruthy();
      expect(container.querySelector(".psr-enter-root")).toBeTruthy();
    });
  });
});
