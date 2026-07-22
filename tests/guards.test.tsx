import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGuard, createRouter, createRouterConfig } from "../src/index";

const A = () => null;
const B = () => null;
const Login = () => null;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("canActivate", () => {
  it("blocks navigation when a guard returns false", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/a", A, { canActivate: [createGuard(() => false)] }).addPage("/b", B),
      ),
    );
    await router.navigateForward("/a");
    expect(router.snapshot$.value).toBeNull();
    expect(router.component$.value).toBeNull();
  });

  it("allows navigation when guards pass, receiving from/to context", async () => {
    const seen: string[] = [];
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/a", A).addPage("/b", B, {
          canActivate: [
            createGuard((ctx) => {
              seen.push(`${ctx.from?.path ?? "null"}->${ctx.to.path}`);
              return true;
            }),
          ],
        }),
      ),
    );
    await router.navigateForward("/a");
    await router.navigateForward("/b");
    expect(router.component$.value).toBe(B);
    expect(seen).toContain("/a->/b");
  });

  it("redirects when a guard returns a path string", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/a", A, { canActivate: [createGuard(() => "/login")] }).addPage("/login", Login),
      ),
    );
    await router.navigateForward("/a");
    expect(router.snapshot$.value?.path).toBe("/login");
    expect(router.component$.value).toBe(Login);
  });

  it("redirects with a redirect-object (data + replace)", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r
          .addPage("/a", A, {
            canActivate: [createGuard(() => ({ redirectTo: "/login", data: { reason: "auth" } }))],
          })
          .addPage("/login", Login),
      ),
    );
    await router.navigateForward("/a");
    expect(router.snapshot$.value?.path).toBe("/login");
    expect(router.snapshot$.value?.data).toMatchObject({ reason: "auth" });
  });
});

describe("canDeactivate", () => {
  it("blocks leaving the active route when it returns false", async () => {
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/a", A, { canDeactivate: [createGuard(() => false)] }).addPage("/b", B),
      ),
    );
    await router.navigateForward("/a");
    await router.navigateForward("/b");
    expect(router.snapshot$.value?.path).toBe("/a");
    expect(router.component$.value).toBe(A);
  });
});

describe("abort on rapid navigation", () => {
  it("only the last navigation commits when an earlier guard is slow", async () => {
    let release!: () => void;
    const gate = new Promise<void>((res) => {
      release = res;
    });
    const slow = vi.fn(async () => {
      await gate;
      return true;
    });
    const router = createRouter(
      createRouterConfig((r) =>
        r.addPage("/a", A, { canActivate: [createGuard(slow)] }).addPage("/b", B),
      ),
    );

    const first = router.navigateForward("/a"); // will hang on the gate
    const second = router.navigateForward("/b"); // supersedes it
    await second;
    release(); // let the aborted guard resolve late
    await first;

    expect(router.component$.value).toBe(B);
    expect(router.snapshot$.value?.path).toBe("/b");
  });
});
