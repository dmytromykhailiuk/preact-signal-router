import { beforeEach, describe, expect, it } from "vitest";
import { createRedirect, createRouter, createRouterConfig } from "../src/index";

const Home = () => null;
const Login = () => null;
const Event = () => null;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("redirect routes", () => {
  it("follows a string redirect", async () => {
    const router = createRouter(
      createRouterConfig((r) => r.addRedirect("/old", "/home").addPage("/home", Home)),
    );
    await router.navigateForward("/old" as never);
    expect(router.snapshot$.value?.path).toBe("/home");
    expect(router.component$.value).toBe(Home);
  });

  it("follows a redirect-object with data", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r
          .addRedirect("/old", createRedirect({ redirectTo: "/home", data: { via: "old" } }))
          .addPage("/home", Home),
      ),
    );
    await router.navigateForward("/old" as never);
    expect(router.snapshot$.value?.path).toBe("/home");
    expect(router.snapshot$.value?.data).toMatchObject({ via: "old" });
  });

  it("follows a redirect function using ctx", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r
          .addRedirect(
            "/enter",
            createRedirect((ctx) => (ctx.to.query.next === "1" ? "/home" : "/login")),
          )
          .addPage("/home", Home)
          .addPage("/login", Login),
      ),
    );
    await router.navigateForward("/enter?next=1" as never);
    expect(router.snapshot$.value?.path).toBe("/home");
  });

  it("uses a ** catch-all as a fallback redirect", async () => {
    const router = createRouter(
      createRouterConfig((r) => r.addPage("/home", Home).addRedirect("**", "/home")),
    );
    await router.navigateForward("/anything/at/all" as never);
    expect(router.snapshot$.value?.path).toBe("/home");
  });

  it("carries params through a redirect target built from ctx", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r.addChildren("/event", (e) =>
          e
            .addRedirect(
              "/:id/go",
              createRedirect((ctx) => `/event/${ctx.to.params.id}`),
            )
            .addPage("/:id", Event),
        ),
      ),
    );
    await router.navigateForward("/event/7/go" as never);
    expect(router.snapshot$.value?.path).toBe("/event/7");
    expect(router.snapshot$.value?.params).toEqual({ id: "7" });
  });
});
