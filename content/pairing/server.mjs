const setupPath = "/__lazycat_setup";
const homeOrigin = new URL(process.env.DUCTER_PUBLIC_URL).origin;
const homeHealth = `http://127.0.0.1:${process.env.DUCTER_PORT || "8080"}/health`;
const { BUN_BE_BUN: _bunMode, ...cliEnv } = process.env;

const pageHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
};

function page(status, { message, pairing } = {}) {
  return new Response(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>连接设备 · Ducter</title>
  <link rel="icon" href="/favicon.ico">
  <style>
    :root { color-scheme: light dark; font: 100%/1.6 system-ui, sans-serif; }
    body { margin: 0; min-height: 100vh; min-height: 100svh; display: grid; place-items: center; background: light-dark(#f5f4ef, #171819); color: light-dark(#242923, #f4f6ef); }
    main { box-sizing: border-box; width: min(calc(100% - 2rem), 30rem); margin-block: 1.5rem; padding: clamp(1.25rem, 5vw, 2.25rem); border: 1px solid light-dark(#dadbd2, #4b5048); border-radius: 1.25rem; background: light-dark(#fffefb, #212421); }
    h1 { font-size: clamp(1.5rem, 5vw, 2rem); line-height: 1.25; margin: 0 0 .75rem; }
    p, dl { margin: 0 0 1rem; }
    dt { font-weight: 600; }
    dd { margin: 0 0 .75rem; }
    img { width: 3rem; height: 3rem; margin-block-end: .75rem; }
    nav { display: flex; flex-wrap: wrap; gap: .25rem 1rem; align-items: center; }
    a { display: inline-flex; align-items: center; min-block-size: 3rem; color: inherit; text-underline-offset: .2em; }
    .primary { padding-inline: 1rem; border-radius: .65rem; font-weight: 600; text-decoration: none; color: light-dark(#fff, #182618); background: light-dark(#3e5741, #bddeb0); }
    :focus-visible { outline: 2px solid light-dark(#155c35, #c6e9be); outline-offset: 3px; }
    code { font-size: .95rem; overflow-wrap: anywhere; user-select: all; }
    .code { display: block; font-size: 1.65rem; font-weight: 700; letter-spacing: .06em; }
    .command { display: block; padding: .65rem .75rem; border-radius: .5rem; background: light-dark(#eeeee6, #343a32); }
  </style>
</head>
<body>
  <main>
    <img src="/favicon.ico" alt="">
    <h1>连接设备</h1>
    ${pairing ? `
    <p>在手机端填写以下地址和配对码。配对码 10 分钟内有效，仅可使用一次。</p>
    <dl>
      <dt>服务器地址</dt>
      <dd><code>${homeOrigin}</code></dd>
      <dt>一次性配对码</dt>
      <dd><code class="code">${pairing.code}</code></dd>
      <dt>在要执行任务的电脑上运行</dt>
      <dd><code class="command">ducter worker ${homeOrigin} --code ${pairing.code}</code></dd>
    </dl>` : `<p>${message}</p>`}
    <nav aria-label="Ducter 连接选项">
      ${pairing ? `<a class="primary" href="${pairing.location}">连接此浏览器</a>` : ""}
      ${status !== 403 ? `<a href="${setupPath}">${pairing ? "生成新配对码" : "重试"}</a>` : ""}
      <a href="/app">打开 Ducter</a>
    </nav>
  </main>
</body>
</html>`, { status, headers: pageHeaders });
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
  return { code, location: `/pair#${fragment.toString().replaceAll("&", "&amp;")}` };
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
      return page(403, { message: "请用微服管理员账号登录后打开「连接设备」。" });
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
