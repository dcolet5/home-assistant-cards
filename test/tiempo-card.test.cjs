// Uso: node test/tiempo-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const STATION = {
  weather: "weather.estacion", forecast: "weather.prevision", temperature: "sensor.temp", temperature_min: "sensor.min", temperature_max: "sensor.max",
  humidity: "sensor.hum", pressure: "sensor.pres", wind_speed: "sensor.viento", wind_bearing: "sensor.rumbo", wind_gust: "sensor.racha", rain: "sensor.lluvia",
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });
  await page.clock.setFixedTime(new Date("2026-10-14T08:20:00Z")); // miércoles, 10:20 en Madrid

  const show = (states = {}, config = {}, opts = {}) => page.evaluate(async ({ states, config, opts }) => {
    const all = {};
    const at = new Date(Date.now() - (opts.ageH || 0) * 3600000).toISOString();
    const put = (id, state, unit, extra) => { all[id] = { state: String(state), last_updated: at, attributes: { unit_of_measurement: unit, ...extra } }; };
    put("weather.estacion", "partlycloudy"); put("weather.prevision", "cloudy", undefined, { temperature: 18, temperature_unit: "°C", humidity: 60, pressure: 1015, pressure_unit: "hPa", wind_speed: 7.2, wind_speed_unit: "km/h", wind_bearing: 90 });
    put("sensor.temp", 17.3, "°C"); put("sensor.min", 11.8, "°C"); put("sensor.max", 17.6, "°C"); put("sensor.hum", 64, "%"); put("sensor.pres", 1016.4, "hPa");
    put("sensor.viento", 14, "km/h"); put("sensor.rumbo", 315, "°"); put("sensor.racha", 31, "km/h"); put("sensor.lluvia", 0, "mm");
    for (const [id, state] of Object.entries(states)) { if (state === null) delete all[id]; else all[id].state = String(state); }
    const base = Date.parse("2026-10-14T08:00:00Z");
    const shift = opts.shift ?? 0;
    const hourly = Array.from({ length: 40 }, (_, i) => ({
      datetime: new Date(base + (i - 2) * 3600000).toISOString(), condition: "cloudy", wind_speed: opts.gale && i === 9 ? 62 : 10,
      temperature: Math.round((17 + shift + 5.5 * Math.sin(((i - 2 + 10 - 9) / 24) * 2 * Math.PI)) * 10) / 10,
      precipitation: opts.dry ? 0 : { 11: 0.4, 12: 1.6, 13: 2.8, 14: 1.1, 15: 0.3 }[i] ?? 0,
    }));
    const daily = [["partlycloudy", 22, 12, 6.2], ["rainy", 18, 13, 11.4], ["sunny", 21, 9, 0], ["lightning-rainy", 19, 11, 4], ["clear-night", 23, 10, 0], ["fog", 20, 10, 0]]
      .map(([condition, temperature, templow, precipitation], i) => ({ datetime: new Date(Date.parse("2026-10-14T10:00:00Z") + i * 86400000).toISOString(), condition, temperature: temperature + shift, templow: templow + shift, precipitation: opts.dry ? 0 : precipitation }));
    window.info = []; window.subs = []; window.off = 0;
    const connection = { subscribeMessage: async (cb, msg) => {
      window.subs.push(msg);
      if (opts.noForecast) throw new Error("sin previsión");
      setTimeout(() => cb({ type: msg.forecast_type, forecast: msg.forecast_type === "hourly" ? hourly : daily }));
      return () => { window.off += 1; };
    } };
    const callWS = async (msg) => ({ [msg.statistic_ids[0]]: Array.from({ length: 34 }, (_, i) => ({ start: 0, mean: 1019 - i * (opts.trend ?? 0.08) })) });
    const card = document.createElement("tiempo-card");
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig(config);
    card.hass = { states: all, locale: { language: "es" }, config: { time_zone: "Europe/Madrid" }, callWS, connection };
    document.querySelector("#host").replaceChildren(card);
    await new Promise((done) => setTimeout(done, 50));
  }, { states, config: opts.only ?? { ...STATION, name: "Mi pueblo", ...config }, opts });
  const text = (sel) => page.locator(`tiempo-card ${sel}`).innerText();
  const hidden = (sel) => page.locator(`tiempo-card ${sel}`).isHidden();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(1200); await page.locator("tiempo-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("tiempo-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline"));
    }).map((e) => e.className || e.tagName);
  });

  await show();
  assert.equal(await text(".temp b"), "17,3°");
  assert.equal(await text(".cond"), "Nubes y claros");
  assert.equal(await text(".range"), "Mín 11,8° · Máx 17,6°");
  assert.equal(await text(".speed"), "14\nkm/h\nNO");
  assert.equal(await text(".gust b"), "31 km/h");
  assert.equal(await text(".pres"), "Presión\n1016 hPa\nbajando");
  assert.equal(await text(".hum .note"), "normal");
  assert.equal(await text(".rain b"), "0 mm");
  assert.equal(await text(".hourly .label"), "Próximas 24 horas");
  assert.equal(await text(".rainy"), "Lluvia a las 19 h · 6,2 mm");
  assert.match(await text(".ticks"), /^Ahora/);
  assert.equal(await page.locator("tiempo-card .day").count(), 5);
  assert.match(await text(".day:nth-child(1)"), /^Hoy\s+6,2 mm\s+12°\s+22°$/);
  assert.match(await text(".day:nth-child(2)"), /^jue/i);
  assert.ok(await hidden(".notice"));
  assert.deepEqual((await page.evaluate(() => window.subs)).map((s) => [s.forecast_type, s.entity_id]), [["hourly", "weather.prevision"], ["daily", "weather.prevision"]]);
  assert.deepEqual(await cut(), []);
  await page.locator("tiempo-card .compass").click();
  await page.locator("tiempo-card .pres").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["sensor.viento", "sensor.pres"]);
  await shot("normal.png");

  // Frío, calma y niebla: avisa de la helada y no inventa dirección del viento.
  await show({ "weather.estacion": "fog", "sensor.temp": -0.4, "sensor.min": -1.2, "sensor.max": 7, "sensor.hum": 96, "sensor.viento": 0, "sensor.rumbo": 0, "sensor.racha": 4 }, {}, { shift: -15, dry: true, trend: 0 });
  assert.equal(await text(".speed"), "Calma\nsin viento");
  assert.equal(await text(".rainy"), "Sin lluvia");
  assert.match(await text(".notice"), /^Posible helada hoy a las \d+ h$|^Posible helada mañana a las \d+ h$/);
  assert.equal(await text(".pres .note"), "estable");
  await shot("frio.png");

  // Verano con tormenta y viento fuerte.
  await show({ "weather.estacion": "lightning-rainy", "sensor.temp": 31.6, "sensor.min": 22, "sensor.max": 34.1, "sensor.viento": 46, "sensor.rumbo": 170, "sensor.racha": 71, "sensor.lluvia": 12.4 }, {}, { shift: 12, gale: true });
  assert.match(await text(".notice"), /^Viento fuerte hoy a las 17 h$/);
  assert.equal(await text(".from"), "S");
  await shot("tormenta.png");

  // Estación parada y sin previsión.
  await show({ "sensor.temp": "unavailable", "sensor.viento": "unknown", "weather.estacion": "unavailable", "weather.prevision": "unavailable" }, {}, { ageH: 60, noForecast: true });
  assert.equal(await text(".temp b"), "—");
  assert.equal(await text(".cond"), "Sin datos");
  assert.equal(await text(".speed"), "—\nsin datos");
  assert.equal(await text(".notice"), "La estación lleva 2 días sin cambios");
  assert.ok(await hidden(".hourly"));
  assert.ok(await hidden(".days"));
  await shot("sin-datos.png");

  // Solo con una entidad weather: usa sus atributos, y al quitar la tarjeta se da de baja.
  await show({}, {}, { only: { weather: "weather.prevision", name: "<img src=x onerror=window.pwn=1>" } });
  assert.equal(await text(".temp b"), "18°");
  assert.equal(await text(".from"), "E");
  assert.equal(await text(".range"), "Mín 12° · Máx 22°");
  assert.ok(await hidden(".gust"));
  assert.ok(await hidden(".rain"));
  assert.equal(await page.evaluate(() => window.pwn), undefined);
  await page.evaluate(async () => { document.querySelector("#host").replaceChildren(); await new Promise((r) => setTimeout(r, 20)); });
  assert.equal(await page.evaluate(() => window.off), 2);

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 1000 });
  await show({ "weather.estacion": "lightning-rainy", "sensor.temp": -10.6, "sensor.rumbo": 225, "sensor.racha": 101, "sensor.lluvia": 112.4 }, {}, { gale: true });
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("tiempo-card").setConfig({})), /weather/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
