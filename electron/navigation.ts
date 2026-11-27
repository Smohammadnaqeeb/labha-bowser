const SEARCH_URL = "https://www.google.com/search?q=";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return character;
    }
  });
}

export function resolveNavigationInput(input: string): string {
  const value = input.trim();
  if (!value) {
    throw new Error("Enter a website address or search term.");
  }

  const explicitScheme = value.match(/^([a-zA-Z][a-zA-Z\d+.-]*):\/\//);
  if (explicitScheme) {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Only HTTP and HTTPS websites can be opened.");
    }
    return url.href;
  }

  const scheme = value.match(/^([a-zA-Z][a-zA-Z\d+.-]*):/);
  const isLocalhost = /^localhost(?:[:/?#]|$)/i.test(value);
  const looksLikeHostWithPort =
    scheme && (scheme[1].includes(".") || scheme[1].toLowerCase() === "localhost");
  if (scheme && !looksLikeHostWithPort) {
    throw new Error("Only HTTP and HTTPS websites can be opened.");
  }

  if (value.includes(" ") || (!value.includes(".") && !isLocalhost)) {
    return `${SEARCH_URL}${encodeURIComponent(value)}`;
  }

  const url = new URL(`https://${value}`);
  if (!url.hostname.includes(".") && url.hostname.toLowerCase() !== "localhost") {
    return `${SEARCH_URL}${encodeURIComponent(value)}`;
  }
  return url.href;
}

export function isWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function createNavigationErrorPage(url: string, reason: string): string {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Page unavailable</title>
    <style>
      :root { color-scheme: dark; font-family: "Segoe UI", sans-serif; background: #101311; color: #e7eae7; }
      * { box-sizing: border-box; }
      body { display: grid; min-height: 100vh; margin: 0; place-items: center; }
      main { width: min(520px, calc(100% - 48px)); }
      .icon { display: grid; width: 48px; height: 48px; margin-bottom: 24px; place-items: center; border: 1px solid #34412f; border-radius: 14px; color: #b7ee76; font-size: 22px; }
      h1 { margin: 0 0 10px; font-size: 22px; font-weight: 600; }
      p, code { color: #929b93; font-size: 13px; line-height: 1.65; overflow-wrap: anywhere; }
      code { display: block; margin-top: 20px; padding: 12px; border-radius: 8px; background: #1d221f; }
    </style>
  </head>
  <body>
    <main>
      <div class="icon" aria-hidden="true">!</div>
      <h1>This site can’t be reached</h1>
      <p>Labha Browser couldn’t load <strong>${escapeHtml(url)}</strong>.</p>
      <code>${escapeHtml(reason)}</code>
    </main>
  </body>
</html>`;

  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}
