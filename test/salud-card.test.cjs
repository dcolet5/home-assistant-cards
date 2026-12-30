// Uso: node test/salud-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const WATCH = [{ entity: "sensor.piscina", name: "Temperatura piscina" }, { entity: "binary_sensor.puerta", name: "Puerta", hours: 72 }, { entity: "sensor.salon", name: "Salón" }, { entity: "sensor.nuevo", name: "Nuevo" }];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = (config = {}, opts = {}) => page.evaluate(async ({ config, opts }) => {
    const states = {}; const entities = {}; const devices = {};
    // Cada aparato: servicio, nombre y sus datos.
    const add = (device, platform, name, list) => {
      if (name) devices[device] = { name };
      for (const [id, state, attributes = {}] of list) {
        states[id] = { state, attributes: { friendly_name: id, ...attributes }, last_changed: new Date().toISOString() };
        entities[id] = { entity_id: id, platform, ...(name && { device_id: device }) };
      }
    };
    const battery = { device_class: "battery" };
    for (let i = 0; i < 40; i++) add(`ok${i}`, "hue", `Bombilla ${i}`, [[`light.ok${i}`, "on"]]);
    add("ph", "mobile_app", "Móvil", [["sensor.movil_battery", "8", battery], ["sensor.movil_x", "unavailable"], ["sensor.movil_y", "1"]]);
    add("p", "mqtt", "Piscina", [["sensor.piscina", "29.4"]]); add("d", "mqtt", "Puerta", [["binary_sensor.puerta", "on"]]); add("s", "mqtt", "Salón", [["sensor.salon", "21"]]); add("n", "mqtt", "Nuevo", [["sensor.nuevo", "5"]]);
    if (!opts.healthy) {
      ["Lámpara", "Persiana", "Radiador", "Enchufe"].forEach((n, i) => add(`t${i}`, "tuya", n, [[`light.t${i}`, "unavailable"], [`sensor.t${i}`, "unavailable"]]));
      add("tv", "webostv", opts.html ? "<img src=x onerror=window.pwn=1>" : "Televisor", [["media_player.tv", "unavailable"]]);
      // Un solo dato que falta no es un aparato caído.
      add("half", "zha", "Sensor medio", [["sensor.h1", "unavailable"], ["sensor.h2", "3"]]);
      add("z1", "zha", "Pasillo", [["binary_sensor.z1", "unavailable"]]); add("z2", "zha", "Trastero", [["binary_sensor.z2", "unavailable"]]);
      add("pl", "mqtt", "Plantas", [["sensor.plantas_battery", "0", battery], ["sensor.plantas", "40"]]); add("ga", "mqtt", "Garaje", [["binary_sensor.garaje_battery", "on", battery]]);
      add("ds", "mqtt", "Desconocida", [["sensor.x_battery", "unknown", battery]]);
      add("", "automation", "", [["automation.riego", "unavailable", { friendly_name: "Riego" }]]);
      add("", "hassio", "", [["update.core", "on", { title: "Home Assistant Core", latest_version: "2027.5.1" }], ["update.otra", "off"]]);
    }
    if (opts.many) for (let i = 0; i < 8; i++) add(`m${i}`, `servicio_${i}`, `Aparato ${i}`, [[`light.m${i}`, "unavailable"]]);
    const now = Date.now() / 1000;
    const ago = (hours) => now - hours * 3600;
    const history = {
      "sensor.piscina": [{ s: "29.4", lu: ago(72) }, { s: "unavailable", lu: ago(20) }, { s: "29.4", lu: ago(19.9) }],
      "binary_sensor.puerta": opts.healthy ? [{ s: "off", lu: ago(72) }, { s: "on", lu: ago(5) }] : [{ s: "on", lu: ago(72) }],
      "sensor.salon": [{ s: "20", lu: ago(72) }, { s: "21", lu: ago(1) }],
      // Recién instalado: aún no se puede decir nada.
      "sensor.nuevo": [{ s: "5", lu: ago(2) }],
    };
    if (opts.healthy) history["sensor.piscina"].push({ s: "28", lu: ago(3) }, { s: "29.4", lu: ago(1) });
    window.info = []; window.asked = 0;
    window.hass = { locale: { language: "es" }, states, entities, devices, callWS: async () => { window.asked++; if (opts.noHistory) throw new Error("no"); return history; } };
    const card = document.createElement("salud-card");
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig(config);
    document.querySelector("#host").replaceChildren(card);
    card.hass = window.hass;
    window.card = card;
    await new Promise((r) => setTimeout(r, 50));
  }, { config: { watch: WATCH, ...config }, opts });
  const text = (sel) => page.locator(`salud-card ${sel}`).innerText();
  const texts = (sel) => page.locator(`salud-card ${sel}`).allInnerTexts();
  const tile = (kind) => page.locator(`salud-card .tile.${kind}`);
  const shot = async (name) => { if (shots) { await page.waitForTimeout(1300); await page.locator("salud-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("salud-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
    }).map((e) => e.className || `${e.tagName} ${e.textContent}`);
  });

  await show();
  // 3 servicios con caídos + 2 parados + 2 pilas + 1 automatización.
  assert.equal(await text(".head b"), "8 cosas que mirar");
  assert.equal(await text(".head span"), "49 de 56 aparatos responden");
  assert.deepEqual(await texts(".tile b"), ["7", "2", "2", "1", "1"]);
  assert.deepEqual(await texts(".row b"), ["Tuya", "Zigbee (ZHA)", "Televisor"]);
  assert.deepEqual(await texts(".row em"), ["Han caído todos: mira la cuenta o la red"]);
  assert.deepEqual(await cut(), []);
  await shot("averias.png");
  await page.locator("salud-card .row").first().click();
  assert.deepEqual(await texts(".inner button"), ["Enchufe", "Lámpara", "Persiana", "Radiador"]);
  await shot("abierta.png");
  await page.locator("salud-card .inner button").first().click();
  await page.locator("salud-card .row").last().click();
  assert.deepEqual(await page.evaluate(() => window.info), ["light.t3", "media_player.tv"]);

  // Parados: un corte y vuelta con el mismo dato no cuenta como cambio.
  await tile("frozen").click();
  assert.deepEqual(await texts(".row"), ["Temperatura piscina\nMás de 3 días", "Puerta\nMás de 3 días"]);
  await shot("parados.png");
  await tile("battery").click();
  assert.deepEqual(await texts(".row"), ["Plantas\n0 %", "Garaje\nBaja"]);
  await tile("broken").click();
  assert.deepEqual(await texts(".row"), ["Riego\nNo carga"]);
  await tile("update").click();
  assert.deepEqual(await texts(".row"), ["Home Assistant Core\n2027.5.1"]);

  // Muchos cambios seguidos en la casa no repiten el trabajo ni las consultas.
  const runs = await page.evaluate(() => {
    let n = 0;
    const analyse = window.card._analyse;
    window.card._analyse = function () { n++; return analyse.call(this); };
    for (let i = 0; i < 200; i++) window.card.hass = { ...window.hass };
    return n;
  });
  assert.equal(runs, 0);
  assert.equal(await page.evaluate(() => window.asked), 1);

  // Lo que no se quiere contar.
  await show({ ignore: ["light.t0"], ignore_integrations: ["zha"], phones: true, updates: false, watch: [], battery: 10 });
  assert.deepEqual(await texts(".tile b"), ["4", "3", "1"]);
  assert.deepEqual(await texts(".row b"), ["Tuya", "Televisor"]);

  // Todo bien.
  await show({}, { healthy: true });
  assert.equal(await text(".head b"), "Todo en orden");
  assert.equal(await text(".fine"), "Todo conectado");
  await tile("frozen").click();
  assert.equal(await text(".fine"), "Todos los sensores se mueven");
  await tile("offline").click();
  await shot("bien.png");

  // Listas largas, sin historial y nombres con HTML.
  await show({}, { many: true, html: true, noHistory: true });
  assert.equal((await texts(".row")).length, 5);
  await page.locator("salud-card .more").click();
  assert.equal((await texts(".row")).length, 11);
  assert.equal(await page.evaluate(() => window.pwn), undefined);

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 900 });
  await show();
  await page.locator("salud-card .row").first().click();
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("salud-card").setConfig({ watch: [{ name: "x" }] })), /entity/);
  await assert.rejects(page.evaluate(() => document.createElement("salud-card").setConfig({ watch: [{ entity: "sensor.x", hours: 0 }] })), /hours/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
