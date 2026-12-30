import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const NEXT_BIN = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (!address || typeof address === "string") {
        srv.close(() => reject(new Error("Could not determine free port")));
        return;
      }
      const { port } = address;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(baseUrl, { redirect: "manual" });
      if (res.status > 0) return;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(
    `Next.js server at ${baseUrl} did not become ready within ${timeoutMs}ms. Run "npm run build" first.`
  );
}

describe("PortfolioLab Integration Tests", () => {
  let serverProc;
  let baseUrl;
  let stderrBuffer = "";

  before(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;

    serverProc = spawn(
      process.execPath,
      [NEXT_BIN, "start", "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: ROOT_DIR,
        env: { ...process.env, NODE_ENV: "production" },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    serverProc.stderr.on("data", (chunk) => {
      stderrBuffer += chunk.toString();
    });

    await waitForServer(baseUrl);
  });

  after(async () => {
    if (!serverProc || serverProc.killed) return;
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        try {
          serverProc.kill("SIGKILL");
        } catch {
          // ignore
        }
        resolve();
      }, 4000);
      serverProc.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
      serverProc.kill();
    });
  });

  it("renders the landing page (/) with hero, CTAs, and all 5 starter templates", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200, `Unexpected status: ${res.status}\n${stderrBuffer}`);
    assert.match(res.headers.get("content-type") ?? "", /text\/html/);

    const html = await res.text();
    assert.match(html, /Test every portfolio before you invest\./);
    assert.match(html, /Open Workbench/);
    assert.match(html, /Read the Guide/);
    assert.match(html, /href="\/app"/);
    assert.match(html, /href="\/guide"/);

    for (const presetId of [
      "boglehead",
      "classic-60-40",
      "tech-growth",
      "all-weather",
      "dividend-income",
    ]) {
      assert.match(
        html,
        new RegExp(`href="/app\\?preset=${presetId}"`),
        `Expected preset link for ${presetId}`
      );
    }
  });

  it("serves both editorial landing images with valid JPEG responses", async () => {
    for (const imgPath of [
      "/images/frontier-editorial.jpg",
      "/images/montecarlo-editorial.jpg",
    ]) {
      const res = await fetch(`${baseUrl}${imgPath}`);
      assert.equal(res.status, 200, `Expected 200 for ${imgPath}`);
      assert.match(res.headers.get("content-type") ?? "", /image\/jpeg/);
      const buf = await res.arrayBuffer();
      assert.ok(buf.byteLength > 10_000, `Expected non-empty image for ${imgPath}`);
    }
  });

  it("redirects legacy shared portfolio URLs (/?p=...) to /app preserving all params", async () => {
    const res = await fetch(
      `${baseUrl}/?p=VTI:60,BND:40&cap=50000&dca=500&r=5y&reb=quarterly`,
      { redirect: "manual" }
    );
    assert.equal(res.status, 307);
    const location = res.headers.get("location") ?? "";
    assert.ok(location.startsWith("/app?"), `Expected redirect to /app, got: ${location}`);

    const parsed = new URL(location, baseUrl);
    assert.equal(parsed.pathname, "/app");
    assert.equal(parsed.searchParams.get("p"), "VTI:60,BND:40");
    assert.equal(parsed.searchParams.get("cap"), "50000");
    assert.equal(parsed.searchParams.get("dca"), "500");
    assert.equal(parsed.searchParams.get("r"), "5y");
    assert.equal(parsed.searchParams.get("reb"), "quarterly");
  });

  it("redirects root preset links (/?preset=...) to /app?preset=...", async () => {
    const res = await fetch(`${baseUrl}/?preset=all-weather`, {
      redirect: "manual",
    });
    assert.equal(res.status, 307);
    const location = res.headers.get("location") ?? "";
    const parsed = new URL(location, baseUrl);
    assert.equal(parsed.pathname, "/app");
    assert.equal(parsed.searchParams.get("preset"), "all-weather");
  });

  it("renders the interactive workbench at /app and /app?preset=all-weather", async () => {
    const baseRes = await fetch(`${baseUrl}/app`);
    assert.equal(baseRes.status, 200);
    const baseHtml = await baseRes.text();
    assert.match(baseHtml, /PortfolioLab/);
    assert.match(baseHtml, /Skip to content/);

    const presetRes = await fetch(`${baseUrl}/app?preset=all-weather`);
    assert.equal(presetRes.status, 200);
  });

  it("renders the methodology guide at /guide with links to /app and /", async () => {
    const res = await fetch(`${baseUrl}/guide`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Guide &amp; Methodology/);
    assert.match(html, /href="\/app"/);
    assert.match(html, /href="\/"/);
  });

  it("returns aligned historical series from /api/market-data", async () => {
    const res = await fetch(`${baseUrl}/api/market-data?symbols=VTI,BND,SPY&range=1y`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control") ?? "", /s-maxage=3600/);

    const data = await res.json();
    assert.equal(data.range, "1y");
    assert.ok(data.series && typeof data.series === "object");

    for (const sym of ["VTI", "BND", "SPY"]) {
      const s = data.series[sym];
      assert.ok(s, `Missing series for ${sym}`);
      assert.equal(s.symbol, sym);
      assert.ok(Array.isArray(s.dates) && s.dates.length >= 100);
      assert.equal(s.dates.length, s.prices.length);
      assert.match(s.dates[0], /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(
        s.prices.every((p) => typeof p === "number" && Number.isFinite(p) && p > 0),
        `Expected positive finite prices for ${sym}`
      );
    }
  });

  it("validates missing symbols (400) and falls back invalid range to 3y on /api/market-data", async () => {
    const missingRes = await fetch(`${baseUrl}/api/market-data`);
    assert.equal(missingRes.status, 400);
    const errJson = await missingRes.json();
    assert.match(errJson.error ?? "", /ticker symbol/i);

    const invalidRangeRes = await fetch(
      `${baseUrl}/api/market-data?symbols=VTI&range=invalid`
    );
    assert.equal(invalidRangeRes.status, 200);
    const data = await invalidRangeRes.json();
    assert.equal(data.range, "3y");
    assert.ok(data.series?.VTI?.prices?.length >= 500);
  });

  it("returns curated defaults and ranked matches from /api/search", async () => {
    const defaultRes = await fetch(`${baseUrl}/api/search`);
    assert.equal(defaultRes.status, 200);
    const defaultData = await defaultRes.json();
    assert.ok(Array.isArray(defaultData.results) && defaultData.results.length > 0);

    const queryRes = await fetch(`${baseUrl}/api/search?q=VTI`);
    assert.equal(queryRes.status, 200);
    const queryData = await queryRes.json();
    assert.ok(Array.isArray(queryData.results) && queryData.results.length > 0);
    assert.equal(queryData.results[0].symbol, "VTI");
  });

  it("returns 404 for unknown routes", async () => {
    const res = await fetch(`${baseUrl}/this-route-does-not-exist`);
    assert.equal(res.status, 404);
  });
});
