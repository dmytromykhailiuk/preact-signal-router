// jsdom doesn't implement window.scrollTo and emits a noisy "Not implemented"
// error (which our try/catch already swallows at runtime). Stub it so test
// output stays clean.
if (typeof window !== "undefined") {
  window.scrollTo = () => {};
}
