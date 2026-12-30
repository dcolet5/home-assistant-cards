// Uso: node test/wifi-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = (changes = {}, config = {}, opts = {}) => page.evaluate(async ({ changes, config, opts }) => {
    const on = (ms, name) => ({ state: "on", attributes: { friendly_name: name, monitor_response_time: ms } });
    const states = {
      "binary_sensor.nube": { state: "on", attributes: {} }, "binary_sensor.router": on(0.5, "Router"),
      "binary_sensor.salon": on(0.4, "Salón"), "binary_sensor.despacho": on(3.2, "Despacho"), "binary_sensor.jardin": on(12.4, "Jardín"),
      "binary_sensor.antena": on(7.02, "Antena"), "image.wifi": { state: "x", attributes: { entity_picture: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 9 9'%3E%3Cpath d='M0 0h3v3H0zM6 0h3v3H6zM0 6h3v3H0zM4 4h2v1H4zM7 7h1v2H7z'/%3E%3C/svg%3E", text: "clave-secreta" } },
    };
    for (const [id, state] of Object.entries(changes)) {
      if (state === null) delete states[id];
      else states[id] = { state, attributes: { ...states[id].attributes, monitor_response_time: state === "on" ? 1 : -1 } };
    }
    const now = Date.now() / 1000;
    window.info = [];
    window.hass = {
      states, locale: { language: "es" },
      callWS: async (msg) => {
        if (opts.noHistory) throw new Error("no");
        return Object.fromEntries(msg.entity_ids.map((id) => [id, id === "binary_sensor.jardin"
          ? [{ s: "on", lu: now - 90000 }, { s: "off", lu: now - 50000 }, { s: "unavailable", lu: now - 40000 }, { s: "off", lu: now - 39990 }, { s: "on", lu: now - 20000 }]
          : [{ s: "on", lu: now - 90000 }]]));
      },
    };
    const card = document.createElement("wifi-card");
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig({ internet: "binary_sensor.nube", router: "binary_sensor.router", zones: ["binary_sensor.salon", "binary_sensor.despacho", { entity: "binary_sensor.jardin", name: "Jardín" }], devices: ["binary_sensor.antena"], qr: "image.wifi", ...config });
    document.querySelector("#host").replaceChildren(card);
    card.hass = window.hass;
    await new Promise((done) => setTimeout(done, 50));
  }, { changes, config, opts });
  const text = (sel) => page.locator(`wifi-card ${sel}`).innerText();
  const hidden = (sel) => page.locator(`wifi-card ${sel}`).isHidden();
  const links = () => page.evaluate(() => [...document.querySelector("wifi-card").shadowRoot.querySelectorAll(".link")].map((l) => l.classList.contains("up")));
  const shot = async (name) => { if (shots) { await page.waitForTimeout(100); await page.locator("wifi-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("wifi-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left || (!e.classList.contains("link") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline"));
    }).map((e) => e.className || e.tagName);
  });

  await show();
  assert.equal(await text(".summary"), "Todo conectado");
  assert.equal(await text(".node.internet"), "Internet\nFunciona");
  assert.equal(await text(".node.router"), "Router\n< 1 ms");
  assert.equal(await text(".node.zones"), "Wifi\n3 de 3");
  assert.equal(await text(".wifi .row:nth-child(3)"), "Jardín\n12 ms");
  assert.deepEqual(await links(), [true, true]);
  // Un corte de segundos no parte el tramo caído.
  assert.equal(await page.locator("wifi-card .wifi .row:nth-child(3) .strip i").count(), 3);
  assert.deepEqual(await cut(), []);
  await shot("bien.png");
  await page.locator("wifi-card .wifi .row:nth-child(1)").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["binary_sensor.salon"]);

  // La clave no está en la página y el código solo sale al pedirlo.
  const html = () => page.evaluate(() => document.querySelector("wifi-card").shadowRoot.innerHTML);
  assert.ok(await hidden(".code"));
  assert.ok(!(await page.locator("wifi-card .code img").getAttribute("src")));
  await page.locator("wifi-card .share").click();
  assert.ok(await page.locator("wifi-card .code img").isVisible());
  assert.equal(await text(".share"), "Esconder el código");
  assert.ok(!(await html()).includes("clave-secreta"));
  await shot("codigo.png");
  await page.locator("wifi-card .share").click();
  assert.ok(await hidden(".code"));

  await show({ "binary_sensor.jardin": "off" });
  assert.equal(await text(".summary"), "Jardín no responde");
  assert.equal(await text(".wifi .row:nth-child(3) b"), "No responde");
  await show({ "binary_sensor.jardin": "off", "binary_sensor.despacho": "off" });
  assert.equal(await text(".summary"), "2 zonas no responden");
  assert.equal(await text(".node.zones"), "Wifi\n1 de 3");
  assert.deepEqual(await cut(), []);
  await shot("zonas.png");
  await show({ "binary_sensor.nube": "off" });
  assert.equal(await text(".summary"), "Sin Internet");
  assert.deepEqual(await links(), [false, true]);
  await shot("sin-internet.png");
  await show({ "binary_sensor.router": "off" });
  assert.equal(await text(".summary"), "El router no responde");
  assert.deepEqual(await links(), [false, false]);

  // Sin datos no es «todo conectado».
  await show({ "binary_sensor.salon": "unavailable", "binary_sensor.despacho": null, "image.wifi": null }, {}, { noHistory: true });
  assert.equal(await text(".summary"), "Faltan datos");
  assert.equal(await text(".wifi .row:nth-child(1) b"), "Sin datos");
  assert.ok(await hidden(".share"));

  await show({}, { internet: undefined, devices: undefined, qr: undefined, name: "<img src=x onerror=window.pwn=1>" });
  assert.equal(await page.evaluate(() => window.pwn), undefined);
  assert.ok(await hidden(".node.internet"));
  assert.ok(await hidden(".devices"));

  await page.setViewportSize({ width: 320, height: 1000 });
  await show({ "binary_sensor.jardin": "off" });
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("wifi-card").setConfig({})), /router o zones/);
  await assert.rejects(page.evaluate(() => document.createElement("wifi-card").setConfig({ router: "a.b", qr: "sensor.x" })), /image/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
