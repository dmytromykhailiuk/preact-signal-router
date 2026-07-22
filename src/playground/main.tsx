import { useComputed } from "@preact/signals";
import { Show } from "@preact/signals/utils";
import { render } from "preact";
import {
  createGuard,
  createResolver,
  createRouter,
  createRouterConfig,
  RouterOutlet,
} from "../index";

/* ------------------------------------------------------------------ *
 * Pages
 * ------------------------------------------------------------------ */

const Home = () => (
  <div class="page">
    <h2>Home</h2>
    <p>Welcome. Use the nav above to move around and watch the transitions.</p>
  </div>
);

const About = () => (
  <div class="page">
    <h2>About</h2>
    <p>A tiny live demo of preact-signal-router.</p>
  </div>
);

const Event = () => {
  // Derive with useComputed and bind the signals directly — no `.value` in the
  // render path, so this page never re-renders.
  const id = useComputed(() => router.snapshot$.value?.params.id ?? "");
  const title = useComputed(() =>
    String(router.snapshot$.value?.data.title ?? "")
  );
  return (
    <div class="page">
      <h2>Event {id}</h2>
      <p>Resolved title: {title}</p>
      <button type="button" onClick={() => router.navigateBack()}>
        ← Back
      </button>
    </div>
  );
};

const Secret = () => (
  <div class="page">
    <h2>Secret</h2>
    <p>You passed the guard.</p>
  </div>
);

const Login = () => (
  <div class="page">
    <h2>Login</h2>
    <p>The guard redirected you here because you are logged out.</p>
    <button
      type="button"
      onClick={() => {
        loggedIn = true;
        router.navigateForward("/secret");
      }}
    >
      Log in and retry
    </button>
  </div>
);

/* ------------------------------------------------------------------ *
 * Config
 * ------------------------------------------------------------------ */

let loggedIn = false;
const authGuard = createGuard(() => (loggedIn ? true : "/login"));
const titleResolver = createResolver(
  async ({ to }) => `Event #${to.params.id}`
);

const routes = createRouterConfig((r) =>
  r
    .addPage("/home", Home)
    .addPage("/about", About)
    .addPage("/login", Login)
    .addPage("/secret", Secret, { canActivate: [authGuard] })
    .addChildren("/event", (e) =>
      e.addPage("/:id", Event, { resolve: { title: titleResolver } })
    )
    .addLazyPage("/lazy", () =>
      Promise.resolve(() => (
        <div class="page">
          <h2>Lazy</h2>
          <p>This page was code-split and loaded on demand.</p>
        </div>
      ))
    )
    .addRedirect("**", "/home")
);

export const router = createRouter(routes, { animations: true });

/* ------------------------------------------------------------------ *
 * Shell
 * ------------------------------------------------------------------ */

function App() {
  return (
    <div class="app">
      <h1>preact-signal-router — playground</h1>
      <nav>
        <button type="button" onClick={() => router.navigateForward("/home")}>
          Home
        </button>
        <button type="button" onClick={() => router.navigateForward("/about")}>
          About
        </button>
        <button
          type="button"
          onClick={() =>
            router.navigateForward(router.path("/event/:id", { id: "42" }))
          }
        >
          Event 42
        </button>
        <button
          type="button"
          onClick={() => router.navigateForward(router.path("/secret"))}
        >
          Secret (guarded)
        </button>
        <button type="button" onClick={() => router.navigateForward("/lazy")}>
          Lazy
        </button>
        <button
          class="ghost"
          type="button"
          onClick={() => router.navigateBack()}
        >
          ← Back
        </button>
        <button
          class="ghost"
          type="button"
          onClick={() => router.navigateRoot("/home")}
        >
          Root
        </button>
      </nav>

      <Status />

      <div class="viewport">
        <RouterOutlet router={router} />
      </div>
    </div>
  );
}

function Status() {
  // Bind each signal directly (via a small useComputed for display fallbacks);
  // conditionals go through <Show>. Status mounts once and never re-renders.
  const path = useComputed(() => router.snapshot$.value?.path ?? "—");
  const direction = useComputed(() => router.direction$.value ?? "—");

  return (
    <div class="status">
      <span>
        path <code>{path}</code>
      </span>
      <span>
        direction <code>{direction}</code>
      </span>
      <span>
        navId <code>{router.navId$}</code>
      </span>
      <Show when={router.pending$}>
        <span class="pending">loading…</span>
      </Show>
    </div>
  );
}

render(<App />, document.getElementById("app") as HTMLElement);
