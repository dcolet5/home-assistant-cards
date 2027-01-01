// Uso: node test/ambiente-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 500 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = (config = {}, opts = {}) => page.evaluate(async ({ config, opts }) => {
    const now = Date.now();
    const temp = [];
    const wet = [];
    for (let m = 1440; m > 0; m -= 20) {
      const t = 18.4 + 1.1 * Math.sin(((1440 - m) / 1440) * 5.2);
      temp.push({ s: opts.gap && m < 700 && m > 600 ? "unavailable" : t.toFixed(2), lu: (now - m * 60000) / 1000 });
      wet.push({ s: (58 - 6 * Math.sin(((1440 - m) / 1440) * 5.2)).toFixed(1), lu: (now - m * 60000) / 1000 });
    }
    window.info = [];
    const last = new Date(now).toISOString();
    window.hass = {
      locale: { language: "es" }, config: { time_zone: "Europe/Madrid" },
      states: { "sensor.t": { state: opts.state ?? "16.9", last_updated: last, attributes: {} }, "sensor.h": { state: "63", last_updated: last, attributes: {} } },
      callWS: async () => { if (opts.noHistory) throw new Error("no"); return { "sensor.t": temp, "sensor.h": wet }; },
    };
    const card = (window.card = document.createElement("ambiente-card"));
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig({ temperature: "sensor.t", humidity: "sensor.h", ...config });
    document.querySelector("#host").replaceChildren(card);
    card.hass = window.hass;
    await new Promise((done) => setTimeout(done, 50));
  }, { config, opts });
  const text = (sel) => page.locator(`ambiente-card ${sel}`).innerText();
  const hidden = (sel) => page.locator(`ambiente-card ${sel}`).isHidden();
  const shot = async (name) => { if (shots) await page.locator("ambiente-card").screenshot({ path: path.join(shots, name) }); };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("ambiente-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left); }).map((e) => e.className || e.tagName);
  });

  await show();
  assert.equal(await text(".value.heat"), "16,9°\nTemperatura · bajando");
  assert.match(await text(".value.wet"), /^63 %\nHumedad/);
  assert.equal(await text(".when"), "Últimas 24 horas");
  assert.equal(await text(".plot.heat span.low"), "16,9°");
  assert.deepEqual(await cut(), []);
  await shot("ambiente.png");
  await page.locator("ambiente-card .value.heat").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["sensor.t"]);

  // Al señalar la curva salen los valores de esa hora; al salir, los de ahora.
  await page.locator("ambiente-card .plots").hover({ position: { x: 100, y: 40 } });
  assert.match(await text(".when"), /^A las \d\d:\d\d$/);
  assert.notEqual(await text(".value.heat b"), "16,9°");
  assert.ok(!(await hidden(".cross")));
  await page.mouse.move(0, 0);
  assert.equal(await text(".value.heat b"), "16,9°");
  assert.ok(await hidden(".cross"));

  // Un corte en los datos deja hueco en la línea.
  await show({}, { gap: true });
  assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelector(".plot.heat .line").getAttribute("d").split("M").length - 1), 2);
  await show({}, { state: "unavailable" });
  assert.equal(await text(".value.heat"), "—\nTemperatura · sin conexión");
  await show({}, { noHistory: true });
  assert.ok(await hidden(".plots"));
  assert.ok(!(await hidden(".empty")));
  await show({ humidity: undefined, theme_colors: true });
  assert.ok(await hidden(".value.wet"));
  assert.ok(await hidden(".plot.wet"));
  await show({ name: "<img src=x onerror=window.pwn=1>" });
  assert.equal(await page.evaluate(() => window.pwn), undefined);

  await page.setViewportSize({ width: 250, height: 500 });
  await show();
  assert.deepEqual(await cut(), []);
  await shot("ambiente-estrecha.png");
  await assert.rejects(page.evaluate(() => document.createElement("ambiente-card").setConfig({})), /temperature/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
