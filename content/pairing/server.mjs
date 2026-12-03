const setupPath = "/__lazycat_setup";
const homeOrigin = new URL(process.env.DUCTER_PUBLIC_URL).origin;
const homeHealth = `http://127.0.0.1:${process.env.DUCTER_PORT || "8080"}/health`;
const { BUN_BE_BUN: _bunMode, ...cliEnv } = process.env;

const pageHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function page(status = 200, { message = "", code = "" } = {}) {
  return new Response(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>连接设备 · Ducter</title>
  <link rel="icon" href="/favicon.ico">
  <style>
    :root { color-scheme: light dark; font: 100%/1.6 system-ui, sans-serif; }
    body { margin: 0; min-height: 100svh; display: grid; place-items: center; background: light-dark(#f5f4ef, #171819); color: light-dark(#242923, #f4f6ef); }
    main { box-sizing: border-box; width: min(calc(100% - 2rem), 30rem); margin-block: 1.5rem; padding: clamp(1.25rem, 5vw, 2.25rem); border: 1px solid light-dark(#dadbd2, #4b5048); border-radius: 1.25rem; background: light-dark(#fffefb, #212421); }
    h1 { font-size: clamp(1.5rem, 5vw, 2rem); line-height: 1.25; margin: 0 0 .75rem; }
    p { margin: 0 0 1rem; }
    img { width: 3rem; height: 3rem; margin-block-end: .75rem; }
    form { display: grid; gap: .65rem; margin-block: 1.25rem .75rem; }
    button, .back { display: grid; place-items: center; min-block-size: 3rem; font: inherit; font-weight: 600; }
    button { width: 100%; padding: .5rem 1rem; border-radius: .65rem; border: 1px solid light-dark(#3e5741, #a9cb9a); background: transparent; color: inherit; cursor: pointer; }
    .primary { color: light-dark(#fff, #182618); background: light-dark(#3e5741, #bddeb0); }
    .back { color: inherit; text-underline-offset: .2em; }
    :focus-visible { outline: 2px solid light-dark(#155c35, #c6e9be); outline-offset: 3px; }
    code { font-size: .95rem; overflow-wrap: anywhere; user-select: all; }
    .code { display: block; font-size: 1.65rem; font-weight: 700; letter-spacing: .06em; }
    .notice { border-inline-start: .2rem solid currentColor; padding-inline-start: .75rem; }
  </style>
</head>
<body>
  <main>
    <img src="/favicon.ico" alt="">
    <h1>连接设备</h1>
    ${status === 403 ? `<p>${message}</p>` : `
    <p>把此浏览器、手机或电脑连接到微服上的 Ducter。</p>
    ${message ? `<p class="notice">${message}</p>` : ""}
    ${code ? `<p>在另一台设备的 Ducter 中选择「连接到你的 Ducter」，填入以下地址和配对码。</p>
    <p>服务器地址<br><code>${homeOrigin}</code></p>
    <p>配对码 <code class="code">${code}</code></p>
    <p>10 分钟内有效，仅可使用一次。</p>` : ""}
    <form method="post" action="${setupPath}">
      ${code ? "" : '<button type="submit" name="device" value="browser" class="primary">连接此浏览器</button>'}
      <button type="submit" name="device" value="other"${code ? ' class="primary"' : ""}>${code ? "生成新的配对码" : "为另一台设备生成配对码"}</button>
    </form>`}
    <a class="back" href="/app">返回 Ducter</a>
  </main>
</body>
</html>`, { status, headers: pageHeaders });
}

async function pairingCode() {
  const live = await fetch(homeHealth, { signal: AbortSignal.timeout(2000) });
  if (!live.ok) throw new Error("Ducter Home is not ready");

  const pair = Bun.spawn([process.execPath, "pair", "--json"], {
    env: cliEnv,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "ignore",
    signal: AbortSignal.timeout(5000),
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
    if (pathname !== "/" && pathname !== setupPath) return new Response(null, { status: 404 });

    // The ingress removes any client-supplied value and sets this after platform authentication.
    if (request.headers.get("X-Ducter-LazyCat-Admin") !== "1") {
      return page(403, { message: "请用微服管理员账号登录后打开「连接设备」。" });
    }
    if (request.method === "GET") return page();
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
    }
    if (request.headers.get("Origin") !== homeOrigin) {
      return page(403, { message: "请从当前微服的 Ducter 页面发起配对。" });
    }

    const device = new URLSearchParams(await request.text()).get("device");
    if (device !== "browser" && device !== "other") {
      return page(400, { message: "请选择要连接的设备。" });
    }

    try {
      const { code, location } = await pairingCode();
      if (device === "browser") return new Response(null, { status: 303, headers: { ...pageHeaders, Location: location } });
      return page(200, { code });
    } catch {
      return page(503, { message: "Ducter 暂时无法生成配对码，请稍后重试。" });
    }
  },
});
