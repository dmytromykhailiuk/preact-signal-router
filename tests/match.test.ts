import { describe, expect, it } from "vitest";
import { addSlash, joinPaths, matchPath, mergePath, parseUrl } from "../src/index";

describe("joinPaths", () => {
  it("collapses slashes and drops empties", () => {
    expect(joinPaths("/page/", "/event", "42")).toBe("page/event/42");
    expect(joinPaths("", "/a/", "", "b")).toBe("a/b");
    expect(joinPaths("/")).toBe("");
  });
});

describe("addSlash / mergePath", () => {
  it("addSlash ensures a single leading slash", () => {
    expect(addSlash("a/b")).toBe("/a/b");
    expect(addSlash("/a/b")).toBe("/a/b");
  });
  it("mergePath joins base and route into an absolute path", () => {
    expect(mergePath("/page", "/event")).toBe("/page/event");
    expect(mergePath("", "/home")).toBe("/home");
    expect(mergePath("/page/", "event/")).toBe("/page/event");
  });
});

describe("parseUrl", () => {
  it("splits path and query", () => {
    expect(parseUrl("/event/42?tab=guide&x=1")).toEqual({
      base: "/event/42",
      query: { tab: "guide", x: "1" },
    });
  });
  it("handles a missing query", () => {
    expect(parseUrl("/event/42")).toEqual({ base: "/event/42", query: {} });
  });
});

describe("matchPath", () => {
  it("matches a static path", () => {
    expect(matchPath("/home", "/home", "full")).toEqual({ isMatch: true, params: {} });
  });

  it("captures params", () => {
    expect(matchPath("/event/:id", "/event/42")).toEqual({
      isMatch: true,
      params: { id: "42" },
    });
    expect(matchPath("/event/:id/step/:sid", "/event/42/step/7")).toEqual({
      isMatch: true,
      params: { id: "42", sid: "7" },
    });
  });

  it("prefix matches allow trailing segments; full matches do not", () => {
    expect(matchPath("/event", "/event/42", "prefix").isMatch).toBe(true);
    expect(matchPath("/event", "/event/42", "full").isMatch).toBe(false);
    expect(matchPath("/event", "/event", "full").isMatch).toBe(true);
  });

  it("fails when a required segment is missing", () => {
    expect(matchPath("/event/:id", "/event").isMatch).toBe(false);
  });

  it("bare ** matches anything", () => {
    expect(matchPath("**", "/literally/anything").isMatch).toBe(true);
  });

  it("** as a trailing segment matches the rest", () => {
    expect(matchPath("/page/**", "/page/deep/nested").isMatch).toBe(true);
    expect(matchPath("/page/**", "/other").isMatch).toBe(false);
  });
});
