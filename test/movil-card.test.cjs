// Uso: node test/movil-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const CARDS = [
  { type: "custom:camaras-card", cameras: [{ entity: "camera.entrada", name: "Entrada" }] },
  { type: "custom:alarma-card", entity: "alarm_control_panel.casa", sensors: [{ entity: "binary_sensor.puerta", name: "Puerta" }] },
  { type: "custom:clima-card", zones: [{ entity: "climate.casa", name: "Calefacción" }] },
  { type: "custom:luces-card", lights: [{ entity: "light.salon", name: "Salón" }, { entity: "light.jardin", name: "Jardín" }] },
  { type: "custom:energia-card", solar: "sensor.solar", house: "sensor.casa", grid_import: "sensor.compra", grid_export: "sensor.venta" },
  { type: "custom:piscina-card", pump: "switch.motor", hours: "sensor.horas", target_hours: 2 },
  { type: "custom:tiempo-card", weather: "weather.casa", temperature: "sensor.fuera", temperature_min: "sensor.min", temperature_max: "sensor.max" },
  { type: "custom:dia-card", bins: "calendar.basura" },
  { type: "custom:wifi-card", internet: "binary_sensor.nube", zones: ["binary_sensor.w1", "binary_sensor.w2"] },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:8px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = (changes = {}, cards = CARDS) => page.evaluate(async ({ changes, cards }) => {
    const local = (ms) => new Date(ms).toLocaleString("sv-SE", { timeZone: "Europe/Madrid" });
    const watts = { unit_of_measurement: "W" };
    const picture = `data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360'><rect width='640' height='360' fill='#5b7083'/><rect y='230' width='640' height='130' fill='#3b4a57'/><rect x='250' y='90' width='130' height='180' fill='#8a6a4f'/></svg>")}#`;
    const states = {
      "camera.entrada": { state: "idle", attributes: { entity_picture: picture } },
      "alarm_control_panel.casa": { state: "disarmed", attributes: { supported_features: 3 } },
      "binary_sensor.puerta": { state: "off", attributes: { device_class: "door" } },
      "climate.casa": { state: "heat", attributes: { hvac_modes: ["off", "heat"], current_temperature: 19.4, temperature: 21, hvac_action: "heating", min_temp: 5, max_temp: 35 } },
      "light.salon": { state: "on", attributes: {} }, "light.jardin": { state: "off", attributes: {} },
      "sensor.solar": { state: "3120", attributes: watts }, "sensor.casa": { state: "2.4", attributes: { unit_of_measurement: "kW" } }, "sensor.compra": { state: "0", attributes: watts }, "sensor.venta": { state: "720", attributes: watts },
      "switch.motor": { state: "on", attributes: {} }, "sensor.horas": { state: "1.2", attributes: {} },
      "weather.casa": { state: "partlycloudy", attributes: { temperature: 9 } }, "sensor.fuera": { state: "10.7", attributes: {} }, "sensor.min": { state: "5.7", attributes: {} }, "sensor.max": { state: "10.8", attributes: {} },
      "calendar.basura": { state: "off", attributes: { message: "Resta", start_time: local(Date.now() + 86400000) } },
      "binary_sensor.nube": { state: "on", attributes: {} }, "binary_sensor.w1": { state: "on", attributes: {} }, "binary_sensor.w2": { state: "off", attributes: {} },
    };
    for (const [id, [state, attributes]] of Object.entries(changes)) states[id] = { state, attributes: { ...states[id].attributes, ...attributes } };
    for (const s of Object.values(states)) s.last_updated = s.last_changed = new Date().toISOString();
    window.info = [];
    window.hass = { states, entities: {}, devices: {}, locale: { language: "es" }, config: { time_zone: "Europe/Madrid" }, callWS: async () => ({}), callApi: async () => [], callService: async () => {}, connection: { subscribeMessage: async () => () => {} } };
    const card = (window.card = document.createElement("movil-card"));
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig({ cards });
    document.querySelector("#host").replaceChildren(card);
    card.hass = window.hass;
    await new Promise((done) => setTimeout(done, 80));
  }, { changes, cards });
  const tile = (n) => page.locator(`movil-card .tile`).nth(n);
  const words = async (n) => (await tile(n).innerText()).split("\n").filter(Boolean);
  const order = () => page.evaluate(() => [...window.card.shadowRoot.querySelector(".grid").children].map((e) => (e.classList.contains("full") ? e.firstElementChild.localName : "·")).join(" "));
  const shot = async (name) => { if (shots) { await page.waitForTimeout(400); await page.locator("movil-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = window.card.shadowRoot;
    const edge = root.querySelector(".grid").getBoundingClientRect();
    return [...root.querySelectorAll(".tile, .tile b, .tile small, .words span")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && (b.right > edge.right + 1 || b.left < edge.left - 1 || e.scrollWidth > e.clientWidth + 1);
    }).map((e) => e.textContent);
  });

  await show();
  assert.deepEqual(await words(0), ["Entrada"]);
  assert.ok(await page.locator("movil-card .camera img").isVisible());
  assert.deepEqual(await words(1), ["Alarma", "Desactivada"]);
  assert.deepEqual(await words(2), ["Calefacción", "19,4°", "Calentando"]);
  assert.deepEqual(await words(3), ["Luces", "1 encendida"]);
  assert.deepEqual(await words(4), ["Consumo", "2,4 kW", "100 % solar"]);
  assert.deepEqual(await words(5), ["Piscina", "En marcha", "1,2 de 2 h"]);
  assert.deepEqual(await words(6), ["Fuera", "10,7°", "5,7° a 10,8°"]);
  assert.deepEqual(await words(7), ["Basura", "Resta", "Mañana"]);
  assert.deepEqual(await words(8), ["Internet", "Funciona", "Wifi: 1 de 2"]);
  assert.deepEqual(await cut(), []);
  // Todo cabe en la pantalla de un móvil corriente.
  assert.ok((await page.locator("movil-card").boundingBox()).height < 740);
  await shot("cerrada.png");

  // Al tocar se abre la tarjeta completa bajo su fila, solo una a la vez, y otro toque la cierra.
  await tile(1).click();
  assert.equal(await order(), "· · · alarma-card · · · · · ·");
  await tile(4).click();
  assert.equal(await order(), "· · · · · energia-card · · · ·");
  assert.equal(await tile(4).getAttribute("aria-expanded"), "true");
  assert.equal(await tile(1).getAttribute("aria-expanded"), "false");
  await tile(2).click();
  await shot("abierta.png");
  await page.evaluate(() => { window.card.hass = { ...window.hass, states: { ...window.hass.states, "climate.casa": { state: "off", attributes: { hvac_modes: ["off", "heat"], current_temperature: 18, min_temp: 5, max_temp: 35 } } } }; });
  assert.match(await page.locator("movil-card clima-card .face").innerText(), /Apagado\n18°/);
  assert.deepEqual(await words(2), ["Calefacción", "18°", "Apagado"]);
  await page.locator("movil-card clima-card .dial").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["climate.casa"]);
  await tile(2).click();
  assert.equal(await order(), "· · · · · · · · ·");
  for (let i = 0; i < 9; i += 1) await tile(i).click();
  assert.equal(await order(), "· · · · · · · · · wifi-card");

  // Averías y falta de datos.
  await show({ "camera.entrada": ["unavailable", {}], "alarm_control_panel.casa": ["triggered", {}], "binary_sensor.puerta": ["on", {}], "climate.casa": ["unavailable", { current_temperature: null }], "light.salon": ["unavailable", {}],
    "sensor.casa": ["unavailable", {}], "switch.motor": ["unavailable", {}], "sensor.fuera": ["unknown", {}], "calendar.basura": ["off", { message: undefined, start_time: undefined }], "binary_sensor.nube": ["off", {}] });
  assert.deepEqual(await words(0), ["Entrada", "Sin conexión"]);
  // Sin conexión no se enseña una imagen vieja como si fuera de ahora.
  assert.ok(await page.locator("movil-card .camera img").isHidden());
  assert.deepEqual(await words(1), ["Alarma", "¡Ha saltado!", "1 abierta"]);
  assert.deepEqual(await words(2), ["Clima", "—", "Sin conexión"]);
  assert.deepEqual(await words(3), ["Luces", "Apagadas", "1 sin conexión"]);
  assert.deepEqual(await words(4), ["Consumo", "—"]);
  assert.deepEqual((await words(5)).slice(0, 2), ["Piscina", "Sin conexión"]);
  assert.equal((await words(6))[1], "9°");
  assert.deepEqual(await words(7), ["Basura", "Nada previsto"]);
  assert.equal((await words(8))[1], "Sin conexión");
  await shot("averias.png");

  await page.setViewportSize({ width: 320, height: 700 });
  await show();
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(show({}, []), /cards/);
  // Una tarjeta mal puesta no deja sin panel a las demás.
  await show({}, [{ type: "entities" }, { type: "custom:clima-card", name: "Clima" }, CARDS[3]]);
  assert.match((await words(0)).join(" "), /Error No admite entities/);
  assert.match((await words(1)).join(" "), /^Clima Error .*termostato/);
  assert.deepEqual(await words(2), ["Luces", "1 encendida"]);
  await tile(0).click();
  assert.equal(await order(), "· · ·");
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
