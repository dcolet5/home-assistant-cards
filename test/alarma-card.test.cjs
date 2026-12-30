// Uso: node test/alarma-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const ID = "alarm_control_panel.casa";
const CONFIG = {
  entity: ID,
  sensors: [{ entity: "binary_sensor.puerta", name: "Puerta principal" }, { entity: "binary_sensor.ventana", name: "Ventana cocina" }, { entity: "binary_sensor.salon", name: "Salón" }],
  events: [{ entity: "binary_sensor.persona", name: "Persona en la entrada" }],
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, timezoneId: "Europe/Madrid" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.install({ time: new Date("2027-05-12T20:00:00+02:00") });
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = async (state, attributes = {}, opts = {}) => {
    await page.evaluate(({ id, state, attributes, config, opts }) => {
      window.calls = []; window.info = [];
      const sensor = (value, device_class) => ({ state: value, last_changed: new Date().toISOString(), attributes: { device_class } });
      const states = {
        [id]: { state, last_changed: new Date(Date.now() - (opts.ago ?? 0) * 1000).toISOString(), attributes: { supported_features: 11, code_format: null, code_arm_required: false, open_sensors: null, ...attributes } },
        "binary_sensor.puerta": sensor(opts.puerta ?? "off", "door"), "binary_sensor.ventana": sensor(opts.ventana ?? "off", "window"),
        "binary_sensor.salon": sensor("off", "motion"), "binary_sensor.persona": sensor("off", "motion"),
      };
      const at = (hours) => Date.now() / 1000 - hours * 3600;
      const history = {
        [id]: [{ s: "disarmed", lu: at(24) }, { s: "arming", lu: at(11.1) }, { s: "armed_away", lu: at(11) }, { s: "disarmed", lu: at(2) }],
        // Volver de «sin conexión» no cuenta como abrir.
        "binary_sensor.puerta": [{ s: "off", lu: at(24) }, { s: "on", lu: at(11.05) }, { s: "off", lu: at(11.04) }, { s: "unavailable", lu: at(6) }, { s: "on", lu: at(5.9) }],
        "binary_sensor.persona": [{ s: "off", lu: at(24) }, { s: "on", lu: at(1) }, { s: "off", lu: at(0.99) }, { s: "on", lu: at(0.98) }, { s: "off", lu: at(0.97) }],
      };
      window.set = (changes) => { Object.assign(states[id], changes); window.card.hass = { ...window.hass, states: { ...states } }; };
      window.hass = {
        locale: { language: "es" }, config: { time_zone: "Europe/Madrid" }, states,
        callWS: async () => { if (opts.noHistory) throw new Error("no"); return history; },
        callService: async (domain, service, data) => { window.calls.push([`${domain}.${service}`, data]); if (opts.fail) throw new Error("no"); },
      };
      const card = document.createElement("alarma-card");
      card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
      card.setConfig(opts.config ?? config);
      document.querySelector("#host").replaceChildren(card);
      window.card = card;
      card.hass = window.hass;
    }, { id: ID, state, attributes, config: CONFIG, opts });
    await page.clock.runFor(50);
  };
  const calls = () => page.evaluate(() => window.calls.splice(0));
  const text = (sel) => page.locator(`alarma-card ${sel}`).innerText();
  const texts = (sel) => page.locator(`alarma-card ${sel}`).allInnerTexts();
  const hidden = (sel) => page.locator(`alarma-card ${sel}`).isHidden();
  const button = (name) => page.locator("alarma-card").getByRole("button", { name, exact: true });
  const shot = async (name) => { if (shots) { await page.clock.runFor(600); await page.locator("alarma-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("alarma-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && !e.matches(".badge") && (b.right > edge.right || b.left < edge.left || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
    }).map((e) => e.className || `${e.tagName} ${e.textContent}`);
  });

  // Desactivada: solo los modos que admite la alarma.
  await show("disarmed", { open_sensors: { "binary_sensor.ventana": "on" } }, { ventana: "on" });
  assert.equal(await text(".texts b"), "Desactivada");
  assert.equal(await text(".texts span"), "Abierto ahora: Ventana cocina");
  assert.deepEqual(await texts(".modes button"), ["Fuera", "En casa"]);
  assert.deepEqual(await texts(".row span"), ["Cerrada", "Abierta", "Sin movimiento"]);
  assert.deepEqual(await texts(".log div div"), ["19:00\nPersona en la entrada", "18:00\nAlarma desactivada", "09:00\nAlarma activada · fuera", "08:57\nPuerta principal · cerrada", "08:57\nPuerta principal · abierta"]);
  assert.ok(await hidden(".watch"));
  assert.deepEqual(await cut(), []);
  await shot("desactivada.png");

  // Activar sin código, y enterarse si no pasa nada.
  await button("Fuera").click();
  assert.deepEqual(await calls(), [["alarm_control_panel.alarm_arm_away", { entity_id: ID }]]);
  assert.ok(await button("Fuera").isDisabled());
  await page.clock.runFor(8500);
  assert.match(await text(".failed"), /no ha cambiado/);
  await button("Fuera").click();
  await calls();
  await page.evaluate(() => window.set({ state: "armed_away" }));
  assert.ok(await hidden(".failed"));
  await page.clock.runFor(9000);
  assert.ok(await hidden(".failed"));

  // Un sensor que falta se avisa.
  await show("disarmed", { open_sensors: { "binary_sensor.puerta_vieja": "unavailable" } });
  assert.equal(await text(".watch"), "La alarma no puede vigilar: puerta vieja (sin conexión)");
  await shot("aviso.png");

  // Cuenta atrás.
  await show("arming", { delay: 60 }, { ago: 18 });
  assert.equal(Number(await text(".count")), 42);
  await page.clock.runFor(2000);
  assert.equal(Number(await text(".count")), 40);

  // Activada: desactivar pide dos toques, y el primero caduca.
  await show("armed_away");
  assert.deepEqual(await texts(".modes button"), ["Desactivar"]);
  assert.ok(await hidden(".label"));
  await shot("activada.png");
  await button("Desactivar").click();
  assert.deepEqual(await calls(), []);
  await page.clock.runFor(4500);
  await button("Desactivar").click();
  await button("Toca otra vez para desactivar").click();
  assert.deepEqual(await calls(), [["alarm_control_panel.alarm_disarm", { entity_id: ID }]]);

  // Con código numérico: teclado, sin enseñar el código ni guardarlo.
  await show("armed_home", { code_format: "number" });
  await button("Desactivar").click();
  for (const key of ["1", "2", "9"]) await button(key).click();
  await button("Borrar").click();
  for (const key of ["3", "4"]) await button(key).click();
  assert.equal(await text(".code"), "••••");
  await shot("codigo.png");
  await button("Aceptar").click();
  assert.deepEqual(await calls(), [["alarm_control_panel.alarm_disarm", { entity_id: ID, code: "1234" }]]);
  assert.ok(await hidden(".pad"));
  assert.equal(await page.evaluate(() => window.card._code), "");
  await show("disarmed", { code_format: "number" });
  await button("En casa").click();
  assert.equal((await calls()).length, 1);
  await show("armed_home", { code_format: "text" }, { fail: true });
  await button("Desactivar").click();
  await page.locator("alarma-card input").fill("abc");
  await page.locator("alarma-card input").press("Enter");
  assert.deepEqual(await calls(), [["alarm_control_panel.alarm_disarm", { entity_id: ID, code: "abc" }]]);
  assert.equal(await text(".failed"), "No se ha podido. Revisa el código");
  assert.equal(await page.locator("alarma-card input").inputValue(), "");

  // Ha saltado.
  await show("triggered", { open_sensors: { "binary_sensor.puerta": "on" } }, { puerta: "on" });
  assert.deepEqual([await text(".texts b"), await text(".texts span")], ["¡Ha saltado!", "Por: Puerta principal"]);
  await shot("saltada.png");

  // Sin conexión, sin historial y nombres con HTML.
  await show("unavailable", {}, { noHistory: true, config: { entity: ID, sensors: [{ entity: "binary_sensor.nada", name: "<img src=x onerror=window.pwn=1>" }] } });
  assert.deepEqual([await text(".texts b"), await text(".texts span")], ["Sin conexión", "No se sabe si está puesta"]);
  assert.ok(await hidden(".modes"));
  assert.equal(await text(".row span"), "Sin conexión");
  assert.equal(await text(".log > div"), "Sin novedades");
  assert.equal(await page.evaluate(() => window.pwn), undefined);
  await page.locator("alarma-card .row").click();
  assert.deepEqual(await page.evaluate(() => window.info), ["binary_sensor.nada"]);

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 900 });
  await show("arming", { delay: 60 }, { ago: 5 });
  assert.deepEqual(await cut(), []);
  await show("disarmed", { supported_features: 47 });
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("alarma-card").setConfig({})), /alarma/);
  await assert.rejects(page.evaluate(() => document.createElement("alarma-card").setConfig({ entity: "alarm_control_panel.x", sensors: ["light.x"] })), /binary_sensor/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
