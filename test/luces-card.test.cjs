// Uso: node test/luces-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const LIGHTS = [
  { entity: "light.salon", name: "Salón", group: "Casa", icon: "mdi:ceiling-light" }, { entity: "light.cocina", name: "Cocina", group: "Casa" },
  { entity: "light.pasillo", name: "Pasillo", group: "Casa" }, { entity: "switch.despacho", name: "Despacho", group: "Casa" },
  { entity: "light.foco", name: "Foco jardín", group: "Fuera" }, { entity: "light.terraza", name: "Terraza", group: "Fuera" }, { entity: "light.piscina", name: "Piscina", group: "Fuera" },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 800 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => {
    customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } });
    customElements.define("ha-icon", class extends HTMLElement { connectedCallback() { this.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v5M5 15a7 7 0 0 1 14 0zM10 18a2 2 0 0 0 4 0"/></svg>'; } });
  });
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = (changes = {}, config = {}, opts = {}) => page.evaluate(async ({ changes, config, opts, lights }) => {
    const all = {};
    window.setLight = (id, state, attributes = {}, minutes = 0) => {
      all[id] = { state, last_changed: new Date(Date.now() - minutes * 60000).toISOString(), attributes: { ...all[id]?.attributes, ...attributes } };
      if (window.card) window.card.hass = { ...window.hass, states: { ...all } };
    };
    window.card = null;
    window.info = []; window.calls = [];
    window.hass = { locale: { language: "es" }, callService: async (domain, service, data) => { window.calls.push([`${domain}.${service}`, data]); if (opts.fail) throw new Error("no"); } };
    for (const id of ["light.salon", "light.cocina", "light.pasillo", "switch.despacho", "light.terraza", "light.piscina"]) window.setLight(id, "off", { friendly_name: id, supported_color_modes: ["onoff"] });
    window.setLight("light.foco", "off", { friendly_name: "foco", supported_color_modes: ["brightness"], brightness: null });
    const card = document.createElement("luces-card");
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig({ lights, ...config });
    document.querySelector("#host").replaceChildren(card);
    window.card = card;
    window.setLight("light.salon", "off");
    for (const [id, args] of Object.entries(changes)) window.setLight(id, ...args);
  }, { changes, config, opts, lights: LIGHTS });
  const set = (...args) => page.evaluate((a) => window.setLight(...a), args);
  const calls = () => page.evaluate(() => window.calls.splice(0));
  const tile = (id) => page.locator(`luces-card .tile:has([data-entity="${id}"])`);
  const status = (id) => tile(id).locator("small").innerText();
  const text = (sel) => page.locator(`luces-card ${sel}`).innerText();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(500); await page.locator("luces-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("luces-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
    }).map((e) => e.className || `${e.tagName} ${e.textContent}`);
  });

  await show();
  assert.equal(await text(".summary"), "Todo apagado");
  assert.ok(await page.locator("luces-card .alloff").isDisabled());
  assert.deepEqual(await page.locator("luces-card h3").allInnerTexts(), ["Casa", "Fuera"]);
  assert.equal(await status("light.salon"), "Apagada");
  await shot("apagadas.png");

  // Encender: se ve al momento, sin esperar a Home Assistant.
  await tile("light.salon").locator("button").click();
  assert.equal(await status("light.salon"), "Encendida");
  assert.equal(await text(".summary"), "1 encendida");
  assert.deepEqual(await calls(), [["homeassistant.turn_on", { entity_id: ["light.salon"] }]]);
  await set("light.salon", "on");
  await tile("light.salon").locator("button").click();
  assert.deepEqual(await calls(), [["homeassistant.turn_off", { entity_id: ["light.salon"] }]]);

  // Varias encendidas, con intensidad, tiempo y una olvidada.
  const evening = { "light.salon": ["on", {}, 130], "light.cocina": ["on", {}, 12], "switch.despacho": ["on", {}, 560], "light.foco": ["on", { brightness: 153, color_mode: "brightness" }, 45] };
  await show(evening);
  assert.equal(await text(".summary"), "4 encendidas");
  assert.equal(await status("light.salon"), "Lleva 2 h");
  assert.equal(await status("light.foco"), "60 % · Lleva 45 min");
  assert.match(await tile("switch.despacho").getAttribute("class"), /long/);
  assert.doesNotMatch(await tile("light.salon").getAttribute("class"), /long/);
  assert.deepEqual(await cut(), []);
  await shot("encendidas.png");

  // Intensidad: mover no envía nada hasta soltar; a cero la apaga.
  const slider = tile("light.foco").locator("input");
  await slider.evaluate((el) => { el.value = 30; el.dispatchEvent(new Event("input", { bubbles: true, composed: true })); });
  assert.equal(await status("light.foco"), "30 %");
  assert.deepEqual(await calls(), []);
  await slider.evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  assert.deepEqual(await calls(), [["light.turn_on", { entity_id: "light.foco", brightness_pct: 30 }]]);
  await set("light.foco", "on", { brightness: 77 }, 46);
  assert.equal(await status("light.foco"), "30 % · Lleva 46 min");
  await slider.evaluate((el) => { el.value = 0; el.dispatchEvent(new Event("change", { bubbles: true })); });
  assert.deepEqual(await calls(), [["homeassistant.turn_off", { entity_id: ["light.foco"] }]]);

  // Apagar todas: solo las encendidas.
  await show(evening);
  await page.locator("luces-card .alloff").click();
  assert.deepEqual(await calls(), [["homeassistant.turn_off", { entity_id: ["light.salon", "light.cocina", "switch.despacho", "light.foco"] }]]);
  assert.equal(await text(".summary"), "Todo apagado");

  // Pulsación larga: abre la ficha y no enciende.
  const box = await tile("light.pasillo").locator("button").boundingBox();
  await page.mouse.move(box.x + 30, box.y + 20);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => window.info), ["light.pasillo"]);
  assert.deepEqual(await calls(), []);

  // Fallo al enviar, sin conexión, color y nombre con HTML.
  await show({ "light.terraza": ["unavailable"], "light.piscina": ["on", { supported_color_modes: ["hs"], color_mode: "hs", rgb_color: [80, 160, 255], brightness: 255 }, 5] }, {}, { fail: true });
  assert.equal(await status("light.terraza"), "Sin conexión");
  assert.ok(await tile("light.terraza").locator("button").isDisabled());
  assert.equal(await tile("light.piscina").evaluate((e) => e.style.getPropertyValue("--glow")), "rgb(80,160,255)");
  await tile("light.cocina").locator("button").click();
  assert.equal(await text(".notice"), "No se ha podido hacer el cambio");
  assert.equal(await status("light.cocina"), "Apagada");
  await shot("color.png");
  await show({}, { lights: [{ entity: "light.salon", name: "<img src=x onerror=window.pwn=1>", group: "<b>x</b>" }, "light.cocina"], all_off: false });
  assert.equal(await page.evaluate(() => window.pwn), undefined);
  assert.ok(await page.locator("luces-card .alloff").isHidden());

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 800 });
  await show({ ...evening, "light.salon": ["on", {}, 1300] });
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("luces-card").setConfig({})), /luz/);
  await assert.rejects(page.evaluate(() => document.createElement("luces-card").setConfig({ lights: ["sensor.x"] })), /light/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
