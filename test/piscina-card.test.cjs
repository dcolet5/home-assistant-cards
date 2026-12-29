// Uso: node test/piscina-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const CONFIG = {
  pump: "switch.motor", power: "sensor.w", light: "light.luz", robot: "switch.robot",
  temperature: "sensor.t", ph: "input_number.ph", hours: "sensor.h", target_hours: 6,
};

const FULL = { energy: "sensor.kwh", surplus: "sensor.sol", schedule: "00:00-23:59" };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 640 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>
    body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#e9eef1;--primary-text-color:#1b2b34;--secondary-text-color:#56656e;--card-background-color:#fff;--divider-color:#d8dee2;--secondary-background-color:#edf1f3}
    body.dark{background:#0d1317;--primary-text-color:#e6edf1;--secondary-text-color:#a3b0b8;--card-background-color:#1a2329;--divider-color:#37444c;--secondary-background-color:#28343b}</style><div id="host"></div>`);
  // Sustituto mínimo del ha-card de Home Assistant.
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement {
    connectedCallback() { this.style.cssText = "display:block;border-radius:16px;background:var(--card-background-color)"; }
  }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = (states = {}, config = {}, opts = {}) => page.evaluate(({ states, config, opts }) => {
    const now = new Date(Date.now() - (opts.tempAgeH || 0) * 3600000).toISOString();
    const base = { "switch.motor": "off", "sensor.w": "667.6", "light.luz": "off", "switch.robot": "off", "sensor.t": "27.4", "input_number.ph": "7.4", "sensor.h": "3.5", "sun.sun": "above_horizon", "sensor.kwh": "2.31", "sensor.sol": "0", ...states };
    const all = {};
    for (const [k, v] of Object.entries(base)) if (v !== null) all[k] = { state: v, last_updated: now, attributes: k === "sensor.t" ? { unit_of_measurement: "°C" } : {} };
    window.calls = []; window.info = [];
    document.body.className = opts.dark ? "dark" : "";
    const card = document.createElement("piscina-card");
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig(config);
    card.hass = { states: all, locale: { language: "es" }, config: { time_zone: "Europe/Madrid" },
      callService: (...a) => window.calls.push(a) };
    document.querySelector("#host").replaceChildren(card);
  }, { states, config: { ...CONFIG, ...config }, opts });
  const text = (sel) => page.locator(`piscina-card ${sel}`).innerText();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(2600); await page.locator("piscina-card").screenshot({ path: path.join(shots, name) }); } };

  await show({ "switch.motor": "on" }, FULL);
  assert.equal(await text(".status"), "En marcha hasta las 23:59");
  assert.equal(await text(".use b"), "668 W");
  assert.equal(await text(".temp .num"), "27,4");
  assert.equal(await text(".temp .unit"), "°C");
  assert.equal(await text(".ph .note"), "Correcto");
  await shot("marcha.png");

  await show({ "switch.motor": "on", "light.luz": "on", "switch.robot": "on", "sun.sun": "below_horizon" }, FULL, { dark: true });
  await shot("oscura.png");

  // Motor parado: no enseña el último consumo guardado. Temperatura vieja: avisa.
  await show({ "input_number.ph": "7.16", "sensor.h": "6" }, {}, { tempAgeH: 60 });
  assert.equal(await text(".status"), "Parada");
  assert.ok(await page.locator("piscina-card .use").isHidden());
  assert.match(await text(".temp .sub"), /Sin cambios desde hace 2 días/);
  assert.match(await text(".ph .note"), /^Bajo/);
  assert.equal(await text(".hours .note"), "Completado");
  await shot("avisos.png");

  await show({ "input_number.ph": "22", "sensor.t": "unavailable", "sensor.h": "unknown", "switch.motor": "unavailable", "switch.robot": null });
  await shot("sin-datos.png");
  assert.equal(await text(".robot .state"), "Sin conexión");
  assert.match(await text(".ph .note"), /dudosa/);
  assert.equal(await text(".temp .num"), "—");
  assert.equal(await text(".hours b"), "Horas sin datos");
  assert.equal(await text(".status"), "Motor sin conexión");
  assert.ok(await page.locator("piscina-card .pump").isDisabled());
  assert.ok(await page.locator("piscina-card .actions .robot").isDisabled());

  // Solo hay movimiento con el motor en marcha.
  const moving = () => page.evaluate(() => document.querySelector("piscina-card").shadowRoot.getAnimations().filter((a) => a.animationName).length);
  await show();
  assert.equal(await moving(), 0);
  await show({ "switch.motor": "on" });
  assert.equal(await moving(), 1);

  // El motor pide confirmación; la luz no.
  await show();
  await page.locator("piscina-card .pump").click();
  assert.equal(await text(".status"), "Toca otra vez para encender");
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await page.locator("piscina-card .pump").click();
  await page.locator("piscina-card .actions .light").click();
  assert.deepEqual(await page.evaluate(() => window.calls), [
    ["homeassistant", "turn_on", { entity_id: "switch.motor" }],
    ["homeassistant", "turn_on", { entity_id: "light.luz" }],
  ]);
  await page.locator("piscina-card .ph").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["input_number.ph"]);

  // La confirmación caduca sola.
  await show();
  await page.locator("piscina-card .pump").click();
  await page.waitForTimeout(4300);
  assert.equal(await text(".status"), "Parada");
  assert.deepEqual(await page.evaluate(() => window.calls), []);

  // Horario, en la zona horaria de Home Assistant (11:00 UTC = 12:00 en Madrid en invierno).
  const at = async (iso, states, config) => {
    await page.clock.setFixedTime(new Date(iso));
    await show(states, { schedule: "11:30-13:30", energy: "sensor.kwh", surplus: "sensor.sol", ...config });
    return text(".status");
  };
  assert.equal(await at("2026-12-29T11:00:00Z", { "switch.motor": "on" }), "En marcha hasta las 13:30");
  assert.equal(await text(".use span"), "2,3 kWh hoy");
  assert.match(await at("2026-12-29T11:00:00Z", {}), /^Parada en su horario/);
  assert.equal(await at("2026-12-29T09:00:00Z", {}), "Arranca a las 11:30");
  assert.equal(await at("2026-12-29T18:00:00Z", {}), "Arranca mañana a las 11:30");
  assert.equal(await at("2026-12-29T18:00:00Z", { "switch.motor": "on" }), "En marcha fuera de horario");
  assert.equal(await at("2026-12-29T00:30:00Z", { "switch.motor": "on" }, { schedule: "23:00-02:00" }), "En marcha hasta las 02:00");
  assert.equal(await at("2026-12-29T14:00:00Z", {}, { schedule: "8:00-10:00, 16:00-18:00" }), "Arranca a las 16:00");
  await assert.rejects(show({}, { schedule: "25:00-26:00" }), /schedule/);

  // Excedente solar: solo con el motor parado y por encima del umbral.
  await at("2026-12-29T09:00:00Z", { "sensor.sol": "3240", "switch.robot": "on" });
  assert.match(await text(".sunny"), /Sobran 3240 W|Sobran 3\.240 W/);
  await shot("excedente.png");
  await at("2026-12-29T09:00:00Z", { "sensor.sol": "3240", "switch.motor": "on" });
  assert.ok(await page.locator("piscina-card .sunny").isHidden());
  await at("2026-12-29T09:00:00Z", { "sensor.sol": "900" });
  assert.ok(await page.locator("piscina-card .sunny").isHidden());

  // Nombre con HTML: se muestra como texto. Entidades opcionales: se ocultan.
  await show({}, { name: "<img src=x onerror=window.pwn=1>", light: undefined, ph: undefined });
  assert.equal(await page.evaluate(() => window.pwn), undefined);
  assert.ok(await page.locator("piscina-card .actions .light").isHidden());
  assert.ok(await page.locator("piscina-card .ph").isHidden());

  // Sin desbordes en móvil estrecho.
  await page.setViewportSize({ width: 320, height: 480 });
  await show({ "input_number.ph": "7.9", "switch.motor": "on", "switch.robot": "on" }, FULL);
  // ha-card recorta lo que sobra, así que se mira cada elemento y no solo la página.
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("piscina-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && (b.right > edge.right || b.left < edge.left || (e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 1));
    }).map((e) => e.className);
  });
  assert.deepEqual(await cut(), []);
  await show({ "switch.motor": "unavailable", "switch.robot": null, "sensor.h": "6" }, FULL, { tempAgeH: 60 });
  assert.deepEqual(await cut(), []);
  await show({ "input_number.ph": "7.9", "switch.motor": "on", "switch.robot": "on" }, FULL);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("piscina-card").setConfig({})), /al menos una entidad/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
