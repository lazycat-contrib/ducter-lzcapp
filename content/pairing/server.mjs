const setupPath = "/__lazycat_setup";
const homeOrigin = new URL(process.env.DUCTER_PUBLIC_URL).origin;
const homeHealth = `http://127.0.0.1:${process.env.DUCTER_PORT || "8080"}/health`;
const { BUN_BE_BUN: _bunMode, ...cliEnv } = process.env;
const template = await Bun.file(new URL("./index.html", import.meta.url)).text();

const pageHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
};

function page(status, { message = "", pairing } = {}) {
  const slots = {
    address: pairing ? homeOrigin : "",
    code: pairing?.code ?? "",
    pairingLink: pairing?.location ?? "/pair",
    pairingHidden: pairing ? "" : "hidden",
    message,
    messageHidden: message ? "" : "hidden",
    retryHidden: status === 403 ? "hidden" : "",
    retryLabel: pairing ? "生成新配对码" : "重试",
  };
  const html = template.replace(/{{(\w+)}}/g, (_, slot) => Bun.escapeHTML(slots[slot]));
  return new Response(html, { status, headers: pageHeaders });
}

async function pairingCode() {
  const pair = Bun.spawn([process.execPath, "pair", "--json"], {
    env: cliEnv,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "ignore",
    signal: AbortSignal.timeout(8000),
  });
  const [text, exitCode] = await Promise.all([new Response(pair.stdout).text(), pair.exited]);
  if (exitCode !== 0) throw new Error("Ducter pairing failed");

  const { code, link } = JSON.parse(text);
  if (typeof code !== "string" || !/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code)) {
    throw new Error("Ducter returned an invalid pairing code");
  }

  const upstreamLink = new URL(link);
  const fingerprint = new URLSearchParams(upstreamLink.hash.slice(1)).get("k");
  const fragment = new URLSearchParams({ c: code });
  if (fingerprint) fragment.set("k", fingerprint);
  return { code, location: `/pair#${fragment}` };
}

Bun.serve({
  hostname: "127.0.0.1",
  port: 8180,
  maxRequestBodySize: 1024,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/") return new Response("ok");
    if (pathname !== setupPath) return new Response(null, { status: 404 });

    // This loopback upstream receives identity headers provided by the authenticated LazyCat ingress.
    const user = request.headers.get("X-HC-User-ID")?.trim();
    const role = request.headers.get("X-HC-User-Role")?.toUpperCase();
    if (!user || role !== "ADMIN") {
      return page(403, { message: "请用微服管理员账号登录后打开「生成配对码」。" });
    }
    if (request.method === "HEAD") return new Response(null, { headers: pageHeaders });
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const live = await fetch(homeHealth, { signal: AbortSignal.timeout(2000) }).catch(() => null);
    if (!live?.ok) {
      return page(503, { message: "Ducter Home 正在启动，请稍后重试。" });
    }

    try {
      return page(200, { pairing: await pairingCode() });
    } catch {
      console.warn("[lazycat-pairing] Ducter failed to issue a pairing code");
      return page(503, { message: "Ducter 暂时无法生成配对码，请稍后重试。" });
    }
  },
});
