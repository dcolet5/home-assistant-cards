// Uso: node test/energia-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const PANELS = Array.from({ length: 10 }, (_, i) => `sensor.panel_${i + 1}_today_s_energy_production`);
const CONFIG = {
  solar: "sensor.solar", house: "sensor.casa", grid_import: "sensor.compra", grid_export: "sensor.venta",
  panels: PANELS, earned: "sensor.compensado", paid: "sensor.pagado", fossil: "sensor.fosil",
  devices: [
    { entity: "sensor.piscina", name: "Piscina", icon: "mdi:pool", switch: "switch.piscina" },
    { entity: "sensor.sai", name: "SAI" },
  ],
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  // Sustitutos mínimos de los elementos de Home Assistant.
  await page.evaluate(() => {
    customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } });
    customElements.define("ha-icon", class extends HTMLElement {
      connectedCallback() { this.style.cssText = "width:20px;height:20px;border-radius:50%;border:2px solid;box-sizing:border-box"; }
    });
  });
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });
  await page.clock.setFixedTime(new Date("2026-06-15T12:00:00Z")); // 14:00 en Madrid

  const show = (states = {}, config = {}, opts = {}) => page.evaluate(({ states, config, opts, PANELS }) => {
    const all = {};
    const put = (id, state, unit, extra) => { all[id] = { state: String(state), attributes: { unit_of_measurement: unit, ...extra } }; };
    put("sensor.solar", 3120, "W"); put("sensor.casa", 840, "W"); put("sensor.compra", 0, "W"); put("sensor.venta", 2280, "W");
    put("sensor.piscina", 626, "W"); put("switch.piscina", "on"); put("sensor.sai", 0, "W");
    put("sensor.compensado", 1.24, "EUR", { last_reset: "2026-06-14T15:56:00Z" }); put("sensor.pagado", 0.87, "EUR", { last_reset: "2026-06-14T15:56:00Z" });
    put("sensor.fosil", 30.9, "%");
    PANELS.forEach((id, i) => {
      put(id, 1300 + (i * 37) % 110, "Wh");
      put(id.replace("today_s", "yesterday_s"), 2000 + i * 10, "Wh");
      put(id.replace("today_s", "this_week_s"), 12000, "Wh");
    });
    for (const [id, state] of Object.entries(states)) {
      if (state === null) delete all[id];
      else if (typeof state === "object") all[id] = state;
      else all[id].state = String(state);
    }
    window.info = []; window.ws = [];
    const until = opts.until ?? 14;
    const callWS = async (msg) => {
      window.ws.push(msg);
      if (opts.noStats) throw new Error("sin estadísticas");
      const start = Date.parse(msg.start_time);
      const series = (fn) => Array.from({ length: until * 12 }, (_, i) => ({ start: start + i * 300000, mean: fn(i / 12) }));
      return {
        "sensor.solar": series((h) => (h < 7 || h > 21 ? 0 : 3300 * Math.sin(((h - 7) / 14) * Math.PI) ** 1.5 * (h > 10.5 && h < 11.2 ? 0.55 : 1))),
        "sensor.casa": series((h) => 320 + 260 * Math.sin(h * 1.7) ** 2 + (h > 8 && h < 9.2 ? 1500 : 0) + (h > 11.5 && h < 13.5 ? 640 : 0)),
      };
    };
    const card = document.createElement("energia-card");
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig(config);
    card.hass = { states: all, locale: { language: "es" }, config: { time_zone: "Europe/Madrid" }, callWS };
    document.querySelector("#host").replaceChildren(card);
  }, { states, config: { ...CONFIG, ...config }, opts, PANELS });
  const text = (sel) => page.locator(`energia-card ${sel}`).innerText();
  const hidden = (sel) => page.locator(`energia-card ${sel}`).isHidden();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(1300); await page.locator("energia-card").screenshot({ path: path.join(shots, name) }); } };
  const flowing = () => page.evaluate(() => [...document.querySelector("energia-card").shadowRoot.querySelectorAll(".dots.on")].map((e) => e.classList[1]));
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("energia-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
    }).map((e) => e.className || e.tagName);
  });

  // Sobra sol.
  await show();
  assert.equal(await text(".summary"), "Sobra sol: va a la red");
  assert.equal(await text(".share"), "100 % solar");
  assert.equal(await text(".node.solar b"), "3,12 kW");
  assert.equal(await text(".node.grid b"), "2,28 kW");
  assert.equal(await text(".node.grid small"), "A la red");
  assert.equal(await text(".house b"), "840 W");
  assert.deepEqual(await flowing(), ["solar-home", "solar-grid"]);
  assert.equal(await text(".devices"), "Piscina\n626 W");
  assert.equal(await text(".today .line b"), "13,3 kWh");
  assert.equal(await text(".versus"), "65 % de ayer");
  assert.equal(await text(".yesterday"), "Ayer 20,5 kWh");
  assert.equal(await text(".week"), "Esta semana 120 kWh");
  assert.equal(await text(".panels .state"), "Los 10 van bien");
  assert.equal(await text(".balance b"), "+0,37 €");
  assert.equal(await text(".since"), "Desde ayer a las 17:56");
  assert.equal(await text(".fossil"), "Red: 31 % de origen fósil");
  // La gráfica empieza a medianoche de Madrid y se pide una sola vez.
  assert.ok(await page.locator("energia-card .chart").isVisible());
  const ws = await page.evaluate(() => window.ws);
  assert.equal(ws.length, 1);
  assert.equal(ws[0].start_time, "2026-06-14T22:00:00.000Z");
  assert.match(await text(".peak"), /^Máximo solar 3,/);
  assert.deepEqual(await cut(), []);
  await shot("sobra.png");
  await page.locator("energia-card .node.grid").click();
  await page.locator("energia-card .devices button").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["sensor.venta", "sensor.piscina"]);

  // Sol y red a la vez, un panel flojo y la depuradora apagada con su último consumo guardado.
  await show({ "sensor.solar": 920, "sensor.casa": 2350, "sensor.compra": 1430, "sensor.venta": 0, "switch.piscina": "off", "sensor.panel_7_today_s_energy_production": 410 });
  assert.equal(await text(".summary"), "Sol y red a la vez");
  assert.equal(await text(".share"), "39 % solar");
  assert.equal(await text(".node.grid small"), "De la red");
  assert.deepEqual(await flowing(), ["solar-home", "grid-home"]);
  assert.ok(await hidden(".devices"));
  assert.equal(await text(".panels .state"), "Panel 7 rinde poco");
  await shot("mixto.png");

  // Cada cable entra en el tramo del anillo de su color, sea cual sea el reparto.
  for (const percent of [2, 13, 22, 23, 50, 77, 78, 95, 98]) {
    await show({ "sensor.solar": percent * 20, "sensor.casa": 2000, "sensor.compra": 2000 - percent * 20, "sensor.venta": 0 });
    const inside = await page.evaluate(() => {
      const root = document.querySelector("energia-card").shadowRoot;
      return [["solar-home", ".ring.s"], ["grid-home", ".ring.g"]].map(([wire, ring]) => {
        const path = root.querySelector(`.flow.${wire}`);
        const end = path.getPointAtLength(path.getTotalLength());
        const turn = Math.atan2(end.x - 174, 152 - end.y) / (2 * Math.PI);
        const { strokeDasharray, strokeDashoffset } = root.querySelector(ring).style;
        const [dash, gap] = strokeDasharray.split(/[ ,]+/).map(parseFloat);
        const total = dash + gap;
        return (((turn * total + parseFloat(strokeDashoffset)) % total) + total) % total < dash;
      });
    });
    assert.deepEqual(inside, [true, true], `${percent} % solar`);
    if ([13, 95].includes(percent)) await shot(`anillo-${percent}.png`);
  }

  // Noche: sin producción no hay avisos de paneles.
  await page.clock.setFixedTime(new Date("2026-06-15T04:30:00Z"));
  const night = Object.fromEntries(PANELS.map((id) => [id, 0]));
  await show({ ...night, "sensor.solar": -3, "sensor.casa": 2375, "sensor.compra": 2378, "sensor.venta": 0 }, {}, { until: 6.5 });
  assert.equal(await text(".summary"), "Todo viene de la red");
  assert.equal(await text(".node.solar b"), "0 W");
  assert.equal(await text(".share"), "0 % solar");
  assert.deepEqual(await flowing(), ["grid-home"]);
  assert.equal(await text(".panels .state"), "Aún sin sol suficiente");
  assert.equal(await text(".versus"), "");
  await shot("noche.png");
  await page.clock.setFixedTime(new Date("2026-06-15T12:00:00Z"));

  // Sin datos: rayas en vez de cifras inventadas, y la suma no se da con un panel caído.
  await show({ "sensor.solar": "unavailable", "sensor.casa": "unknown", "sensor.compra": null, "sensor.venta": "unavailable", "sensor.panel_3_today_s_energy_production": "unavailable", "sensor.pagado": "unavailable" }, {}, { noStats: true });
  assert.equal(await text(".summary"), "Sin datos de las placas");
  assert.equal(await text(".node.grid b"), "—");
  assert.equal(await text(".today .line b"), "—");
  assert.equal(await text(".panels .state"), "Panel 3 sin datos");
  assert.equal(await text(".balance b"), "—");
  assert.ok(await hidden(".share"));
  assert.ok(await hidden(".chart"));
  assert.deepEqual(await flowing(), []);
  await shot("sin-datos.png");

  // Configuración mínima en kW: la red se deduce y lo demás no aparece.
  const kw = (state) => ({ state, attributes: { unit_of_measurement: "kW" } });
  await show({ "sensor.solar": kw("0.5"), "sensor.casa": kw("1.5") }, { grid_import: undefined, grid_export: undefined, panels: undefined, devices: undefined, earned: undefined, paid: undefined, fossil: undefined, name: "<img src=x onerror=window.pwn=1>" }, { noStats: true });
  assert.equal(await text(".node.grid b"), "1 kW");
  assert.equal(await text(".share"), "33 % solar");
  for (const sel of [".devices", ".today", ".panels", ".cash"]) assert.ok(await hidden(sel), sel);
  assert.equal(await page.evaluate(() => window.pwn), undefined);

  // Un aparato con bola propia: sale de la lista, sigue a la vista parado y no enseña el último consumo guardado.
  const bubble = { devices: [{ ...CONFIG.devices[0], bubble: true }, CONFIG.devices[1]] };
  await show({}, bubble);
  assert.equal(await text(".node.extra b"), "626 W");
  assert.equal(await text(".node.extra small"), "Piscina");
  assert.equal((await page.locator("energia-card .node.extra i").boundingBox()).width, (await page.locator("energia-card .node.solar svg").boundingBox()).width);
  assert.ok(await hidden(".devices"));
  assert.deepEqual(await flowing(), ["solar-home", "solar-grid", "home-extra"]);
  assert.deepEqual(await cut(), []);
  await page.locator("energia-card .node.extra").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["sensor.piscina"]);
  await shot("bola.png");
  await show({ "switch.piscina": "off", "sensor.sai": 145 }, bubble);
  assert.equal(await text(".node.extra b"), "0 W");
  assert.equal(await text(".devices"), "SAI\n145 W");
  assert.deepEqual(await flowing(), ["solar-home", "solar-grid"]);
  await shot("bola-parada.png");
  // Con «pool» la bola es una piscina: el agua solo se mueve con el motor en marcha.
  const pool = { devices: [{ ...CONFIG.devices[0], bubble: "pool" }] };
  const waves = () => page.evaluate(() => getComputedStyle(document.querySelector("energia-card").shadowRoot.querySelector(".pool .front")).animationName);
  await show({}, pool);
  assert.equal(await waves(), "swell");
  assert.equal(await page.locator("energia-card .node.extra ha-icon").count(), 0);
  assert.deepEqual(await cut(), []);
  await shot("piscina.png");
  if (shots) await page.locator("energia-card .stage").screenshot({ path: path.join(shots, "piscina-cerca.png") });
  await show({ "switch.piscina": "off" }, pool);
  assert.equal(await waves(), "none");
  if (shots) await page.locator("energia-card .stage").screenshot({ path: path.join(shots, "piscina-parada.png") });
  await show({ "switch.piscina": "unavailable" }, bubble);
  assert.equal(await text(".node.extra b"), "—");
  await show();
  assert.ok(await hidden(".node.extra"));
  await assert.rejects(show({}, { devices: CONFIG.devices.map((d) => ({ ...d, bubble: true })) }), /bubble/);

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 1000 });
  await show({ "sensor.solar": 920, "sensor.casa": 12350, "sensor.compra": 11430, "sensor.venta": 0, "sensor.sai": 145 });
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");
  await show({ "sensor.piscina": 1626 }, bubble);
  assert.deepEqual(await cut(), []);
  await shot("bola-estrecha.png");
  await show({}, pool);
  assert.deepEqual(await cut(), []);
  if (shots) await page.locator("energia-card .stage").screenshot({ path: path.join(shots, "piscina-estrecha.png") });

  await assert.rejects(page.evaluate(() => document.createElement("energia-card").setConfig({})), /solar/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
