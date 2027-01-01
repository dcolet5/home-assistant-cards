// Uso: node test/clima-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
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
    const all = {
      "climate.casa": { state: "heat", attributes: { friendly_name: "Casa", hvac_modes: ["off", "heat"], min_temp: 5, max_temp: 35, target_temp_step: 0.5, preset_modes: ["none", "manual", "auto", "temporary_manual"], current_temperature: 19.4, temperature: 21, hvac_action: "heating", preset_mode: "manual" } },
      "climate.aire": { state: "off", attributes: { friendly_name: "Aire", hvac_modes: ["off", "heat_cool", "dry", "cool", "heat", "fan_only"], min_temp: 16, max_temp: 32, target_temp_step: 0.5, fan_modes: ["auto", "1", "2", "3"], preset_modes: ["away", "none"], current_temperature: 17, temperature: 22, fan_mode: "1", preset_mode: "none" } },
      "sensor.fuera": { state: "6.9", attributes: { unit_of_measurement: "°C" } },
    };
    window.setClimate = (id, state, attributes) => {
      all[id] = { state: state ?? all[id].state, attributes: { ...(state === "unavailable" ? {} : all[id]?.attributes), ...attributes } };
      window.card.hass = { ...window.hass, states: { ...all } };
    };
    // Un día de invierno: la calefacción arranca por la mañana y por la tarde.
    const now = Date.now() / 1000;
    const day = [];
    let t = 19.6;
    for (let m = 1440; m >= 0; m -= 10) {
      const heating = !opts.cold && ((m < 1330 && m > 1190) || (m < 800 && m > 590) || m < 60);
      t += heating ? 0.12 : -0.035;
      day.push({ s: "heat", lu: now - m * 60, a: { current_temperature: Math.round(t * 10) / 10, temperature: m < 1340 && m > 560 ? 21 : 18.5, hvac_action: heating ? "heating" : "idle" } });
    }
    window.info = []; window.calls = [];
    window.hass = {
      locale: { language: "es" }, config: { time_zone: "Europe/Madrid" },
      callService: async (domain, service, data) => { window.calls.push([domain, service, data]); if (opts.fail) throw new Error("no"); },
      callWS: async (msg) => { if (opts.noHistory) throw new Error("no"); return { [msg.entity_ids[0]]: msg.entity_ids[0] === "climate.casa" ? day : [{ s: "off", lu: now - 86400, a: { current_temperature: 16, temperature: 22 } }, { s: "off", lu: now - 40000, a: { current_temperature: 17, temperature: 22 } }] }; },
    };
    const card = (window.card = document.createElement("clima-card"));
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig({ outdoor: "sensor.fuera", zones: [{ entity: "climate.casa", name: "Calefacción" }, { entity: "climate.aire", name: "Buhardilla" }], ...config });
    document.querySelector("#host").replaceChildren(card);
    window.setClimate("climate.casa");
    for (const [id, [state, attributes]] of Object.entries(changes)) window.setClimate(id, state, attributes);
    await new Promise((done) => setTimeout(done, 50));
  }, { changes, config, opts });
  const set = (id, state, attributes) => page.evaluate((a) => window.setClimate(...a), [id, state, attributes]);
  const calls = () => page.evaluate(() => window.calls.splice(0));
  const text = (sel) => page.locator(`clima-card ${sel}`).innerText();
  const hidden = (sel) => page.locator(`clima-card ${sel}`).isHidden();
  const off = (sel) => page.locator(`clima-card ${sel}`).isDisabled();
  const click = (sel) => page.locator(`clima-card ${sel}`).click();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(100); await page.locator("clima-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("clima-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline"));
    }).map((e) => e.className || e.tagName);
  });

  await show();
  assert.equal(await text(".outdoor"), "Fuera 6,9°");
  assert.equal(await text(".face"), "Calentando\n19,4°\nObjetivo 21°");
  assert.equal(await text(".zone:nth-child(2)"), "Buhardilla\n17°\nApagado");
  assert.equal((await text(".modes")).replace(/\s+/g, " "), "Apagado Calor");
  assert.equal((await text(".preset")).replace(/\s+/g, " "), "Uso Manual Programa");
  assert.ok(await hidden(".fan"));
  assert.ok(await hidden(".hint"));
  assert.match(await text(".ran"), /^Ha funcionado \d+ h( \d+ min)?$/);
  assert.equal(await text(".starts"), "3 arranques");
  assert.deepEqual(await cut(), []);
  await click(".dial");
  await click(".outdoor");
  assert.deepEqual(await page.evaluate(() => window.info), ["climate.casa", "sensor.fuera"]);
  await shot("calentando.png");

  // Tres pulsaciones, una sola orden; el objetivo cambia al momento y no salta atrás.
  for (let i = 0; i < 3; i += 1) await click(".step[data-act=up]");
  assert.equal(await text(".face i"), "22,5°");
  assert.deepEqual(await calls(), []);
  await page.waitForTimeout(1000);
  assert.deepEqual(await calls(), [["climate", "set_temperature", { entity_id: "climate.casa", temperature: 22.5 }]]);
  await set("climate.casa", "heat", { current_temperature: 19.5 });
  assert.equal(await text(".face i"), "22,5°");
  await set("climate.casa", "heat", { temperature: 22.5 });
  await set("climate.casa", "heat", { temperature: 20 });
  assert.equal(await text(".face i"), "20°");
  // Subir y volver a bajar no envía nada; al quitar la tarjeta se envía lo pendiente.
  await click(".step[data-act=up]");
  await click(".step[data-act=down]");
  await page.waitForTimeout(1000);
  assert.deepEqual(await calls(), []);
  await click(".step[data-act=down]");
  await page.evaluate(() => document.querySelector("#host").replaceChildren());
  assert.equal((await calls())[0][2].temperature, 19.5);

  // Modos, programa y ventilador.
  await show();
  await click(".mode[data-mode=off]");
  await click(".preset [data-preset=auto]");
  await click(".zone:nth-child(2)");
  assert.equal(await text(".face"), "Apagado\n17°");
  assert.ok(await off(".step[data-act=up]"));
  assert.ok(await hidden(".fan"));
  assert.equal(await text(".ran"), "No ha funcionado");
  await shot("apagado.png");
  await click(".mode[data-mode=cool]");
  await set("climate.aire", "cool", { current_temperature: 27, temperature: 24 });
  assert.equal(await text(".face"), "Frío\n27°\nObjetivo 24°");
  assert.equal((await text(".modes")).replace(/\s+/g, " "), "Apagado Calor Frío Auto Secar Aire");
  await click(".fan [data-fan='2']");
  assert.deepEqual((await calls()).map((c) => [c[1], Object.values(c[2])[1]]), [["set_hvac_mode", "off"], ["set_preset_mode", "auto"], ["set_hvac_mode", "cool"], ["set_fan_mode", "2"]]);
  assert.deepEqual(await cut(), []);
  await shot("frio.png");
  await set("climate.aire", "fan_only", { temperature: null });
  assert.equal(await text(".face"), "Aire\n27°");
  assert.ok(await off(".step[data-act=down]"));
  await set("climate.aire", "heat_cool", { target_temp_low: 20, target_temp_high: 25 });
  assert.equal(await text(".face span"), "Objetivo 20° – 25°");

  // Objetivo muy por debajo: explica por qué no arranca y no aplasta la curva.
  await show({ "climate.casa": ["heat", { current_temperature: 18.6, temperature: 11.5, hvac_action: "idle" }] }, {}, { cold: true });
  assert.equal(await text(".face small"), "En espera");
  assert.equal(await text(".hint"), "Ya hace más calor del que pides");
  await shot("espera.png");

  // Límites, fallo al enviar, sin conexión y sin historial.
  await show({ "climate.casa": ["heat", { temperature: 35 }] }, {}, { fail: true, noHistory: true });
  assert.ok(await off(".step[data-act=up]"));
  assert.ok(await hidden(".panel"));
  await click(".step[data-act=down]");
  await page.waitForTimeout(1000);
  assert.equal(await text(".notice"), "No se ha podido hacer el cambio");
  assert.equal(await text(".face i"), "35°");
  await show({ "climate.casa": ["unavailable", {}] }, {}, { noHistory: true });
  assert.equal(await text(".face"), "Sin conexión\n—");
  assert.ok(await hidden(".modes"));

  // Cuatro zonas en dos filas; un radiador conectado que no envía nada no es «sin conexión».
  const four = { zones: ["climate.casa", "climate.aire", { entity: "climate.r1", name: "Menjador" }, { entity: "climate.r2", name: "Sala estar" }] };
  const mute = ["unknown", { hvac_modes: [], min_temp: 7, max_temp: 35, current_temperature: null }];
  await show({ "climate.r1": mute, "climate.r2": mute }, four, { noHistory: true });
  assert.equal(await text(".zone:nth-child(3)"), "Menjador\n—\nSin datos");
  const tops = await page.evaluate(() => [...document.querySelector("clima-card").shadowRoot.querySelectorAll(".zone")].map((z) => z.offsetTop));
  assert.ok(tops[0] === tops[1] && tops[2] === tops[3] && tops[2] > tops[0]);
  assert.deepEqual(await cut(), []);
  await shot("cuatro.png");
  await click(".zone:nth-child(3)");
  assert.equal(await text(".face"), "Sin datos\n—");
  assert.ok(await hidden(".modes"));
  assert.ok(await off(".step[data-act=up]"));
  await shot("sin-datos.png");

  // Un solo termostato y nombre con HTML.
  await show({}, { zones: undefined, entity: "climate.casa", outdoor: undefined });
  assert.equal(await text(".name"), "Casa");
  assert.ok(await hidden(".zones"));
  assert.ok(await hidden(".outdoor"));
  await show({}, { zones: [{ entity: "climate.casa", name: "<img src=x onerror=window.pwn=1>" }, "climate.aire"] });
  assert.equal(await page.evaluate(() => window.pwn), undefined);

  // Termostato que manda los grados en otra escala: se ve y se manda bien.
  const odd = { hvac_modes: ["off", "heat_cool"], min_temp: 1, max_temp: 7, target_temp_step: 0.5, preset_modes: undefined, current_temperature: 41, temperature: 4, hvac_action: undefined };
  const oddZone = { entity: "climate.casa", name: "Calefacción", current_factor: 0.5, target_factor: 5, step: 0.5, heating: true };
  await show({ "climate.casa": ["heat_cool", odd] }, { zones: [oddZone] }, { noHistory: true });
  assert.equal(await text(".face"), "Calor\n20,5°\nObjetivo 20°");
  assert.equal((await text(".modes")).replace(/\s+/g, " "), "Apagado Calor");
  await click(".step[data-act=up]");
  assert.equal(await text(".face i"), "20,5°");
  await page.waitForTimeout(1000);
  await click(".mode[data-mode=off]");
  await click(".mode[data-mode=heat]");
  assert.deepEqual((await calls()).map((c) => [c[1], Object.values(c[2])[1]]), [["set_temperature", 4.1], ["set_hvac_mode", "off"], ["set_hvac_mode", "heat_cool"]]);
  await set("climate.casa", "heat_cool", { temperature: 4.1 });
  assert.equal(await text(".face i"), "20,5°");
  await set("climate.casa", "heat_cool", { temperature: 7 });
  await page.evaluate(() => window.card._pending.clear());
  await set("climate.casa", "heat_cool", { temperature: 7 });
  assert.equal(await text(".face i"), "35°");
  assert.ok(await off(".step[data-act=up]"));
  await assert.rejects(page.evaluate(() => document.createElement("clima-card").setConfig({ zones: [{ entity: "climate.x", target_factor: 0 }] })), /mayores que cero/);

  // Sin hvac_action, los arranques se deducen; el baile de medio grado no cuenta.
  const guess = (raw, heating = true) => page.evaluate(async ({ raw, heating }) => {
    const now = Date.now() / 1000;
    const callWS = async (msg) => ({ [msg.entity_ids[0]]: raw.map((t, i) => ({ s: t === "off" ? "off" : "heat_cool", lu: now - 80000 + i * 600, a: { hvac_modes: ["off", "heat_cool"], current_temperature: t === "off" ? 40 : t, temperature: 4 } })) });
    window.card._hass = { ...window.card._hass, callWS };
    window.card.setConfig({ zones: [{ entity: "climate.casa", current_factor: 0.5, target_factor: 5, heating }] });
    await new Promise((done) => setTimeout(done, 50));
  }, { raw, heating });
  await guess([38, 37, 36, 37, 36, 37, 38, 37, 38, 39, 40, 39, 40, 38, 39, 40, 39, 38, 37, 36]);
  assert.equal(await text(".starts"), "≈ 2 arranques");
  await guess([38, 37, 38, 37, 36]);
  assert.equal(await text(".starts"), "≈ 0 arranques");
  await guess([36, 38, "off", 40]);
  assert.equal(await text(".starts"), "≈ 1 arranque");
  await guess([36, 38], false);
  assert.ok(await hidden(".starts"));

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 1000 });
  await show({ "climate.aire": ["heat", { temperature: 22.5 }], "climate.casa": ["heat", { preset_mode: "temporary_manual" }] });
  assert.deepEqual(await cut(), []);
  await click(".zone:nth-child(2)");
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("clima-card").setConfig({})), /termostato/);
  await assert.rejects(page.evaluate(() => document.createElement("clima-card").setConfig({ zones: ["light.x"] })), /climate/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
