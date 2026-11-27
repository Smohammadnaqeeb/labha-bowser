import { describe, expect, it } from "vitest";
import {
  createNavigationErrorPage,
  isWebUrl,
  resolveNavigationInput,
} from "../electron/navigation";

describe("resolveNavigationInput", () => {
  it("uses HTTPS for bare domain names", () => {
    expect(resolveNavigationInput("example.com")).toBe("https://example.com/");
  });

  it("supports local and port-qualified addresses", () => {
    expect(resolveNavigationInput("localhost:5173")).toBe("https://localhost:5173/");
    expect(resolveNavigationInput("example.com:8080/path")).toBe(
      "https://example.com:8080/path",
    );
  });

  it("preserves explicit HTTP and HTTPS URLs", () => {
    expect(resolveNavigationInput("http://example.com/path")).toBe("http://example.com/path");
    expect(resolveNavigationInput("https://example.com/path")).toBe("https://example.com/path");
  });

  it("turns search terms into an encoded web search", () => {
    expect(resolveNavigationInput("hello world")).toBe(
      "https://www.google.com/search?q=hello%20world",
    );
  });

  it("rejects unsafe and empty input", () => {
    expect(() => resolveNavigationInput("javascript:alert(1)")).toThrow(
      "Only HTTP and HTTPS",
    );
    expect(() => resolveNavigationInput("  ")).toThrow("Enter a website address");
  });
});

describe("isWebUrl", () => {
  it("allows only valid HTTP and HTTPS URLs", () => {
    expect(isWebUrl("https://example.com")).toBe(true);
    expect(isWebUrl("http://example.com")).toBe(true);
    expect(isWebUrl("file:///C:/secret.txt")).toBe(false);
    expect(isWebUrl("not a url")).toBe(false);
  });
});

describe("createNavigationErrorPage", () => {
  it("escapes page URLs and network errors in the local error document", () => {
    const page = createNavigationErrorPage(
      "https://example.com/?q=<script>",
      "Network error: <script>alert(1)</script>",
    );
    const html = decodeURIComponent(page.slice(page.indexOf(",") + 1));

    expect(page.startsWith("data:text/html;charset=utf-8,")).toBe(true);
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("This site can’t be reached");
  });
});
