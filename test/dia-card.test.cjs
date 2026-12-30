// Uso: node test/dia-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

const CONFIG = {
  bins: "calendar.basuras", list: "todo.compra",
  people: [{ entity: "person.ana", name: "Ana" }, { entity: "person.luis", name: "Luis" }, { entity: "person.marta", name: "Marta" }],
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, timezoneId: "Europe/Madrid" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  // Miércoles 12 de mayo de 2027. Los martes, jueves y domingos, dos cubos; miércoles, resto; viernes, papel.
  const show = async (time, config = CONFIG, opts = {}) => {
    await page.clock.setFixedTime(new Date(`2027-05-${time}+02:00`));
    await page.evaluate(async ({ config, opts }) => {
      const event = (day, summary) => ({ summary, start: { dateTime: `2027-05-${day}T21:00:00+02:00` }, end: { dateTime: `2027-05-${day}T23:00:00+02:00` } });
      const events = opts.events ?? [event("16", "Envases / orgánica"), event("11", "Envases / orgánica"), event("12", "Resto"), event("13", "Envases / orgánica"), event("14", "Papel"), event("18", "Envases / orgánica")];
      window.items = opts.items ?? [{ uid: "1", summary: "Leche", status: "needs_action" }, { uid: "2", summary: "Pan", status: "completed" }, { uid: "3", summary: "Tomates", status: "needs_action" }, { uid: "4", summary: "Pilas AAA", status: "needs_action" }];
      window.calls = []; window.paths = []; window.info = []; window.stopped = 0;
      const person = (state) => ({ state, attributes: {} });
      window.hass = {
        locale: { language: "es" }, config: { time_zone: "Europe/Madrid" },
        states: {
          "calendar.basuras": { state: "off", attributes: {} }, "todo.compra": { state: opts.todo ?? "3", attributes: { friendly_name: "Lista de la compra" } },
          "person.ana": person("home"), "person.luis": person("not_home"), "person.marta": person("Trabajo"),
        },
        callApi: async (method, url) => { window.paths.push(url); if (opts.noCalendar) throw new Error("no"); return events; },
        connection: { subscribeMessage: async (callback) => { window.push = () => callback({ items: window.items }); window.push(); return async () => { window.stopped++; }; } },
        callService: async (domain, service, data) => {
          window.calls.push([`${domain}.${service}`, data]);
          if (opts.fail) throw new Error("no");
          if (service === "update_item") window.items = window.items.map((i) => (i.uid === data.item ? { ...i, status: data.status } : i));
          if (service === "add_item") window.items = [...window.items, { uid: `n${window.items.length}`, summary: data.item, status: "needs_action" }];
          if (service === "remove_completed_items") window.items = window.items.filter((i) => i.status !== "completed");
          window.push();
        },
      };
      const card = document.createElement("dia-card");
      card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
      card.setConfig(config);
      document.querySelector("#host").replaceChildren(card);
      card.hass = window.hass;
      window.card = card;
      await new Promise((r) => setTimeout(r, 50));
    }, { config, opts });
  };
  const calls = () => page.evaluate(() => window.calls.splice(0));
  const text = (sel) => page.locator(`dia-card ${sel}`).innerText();
  const texts = (sel) => page.locator(`dia-card ${sel}`).allInnerTexts();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(400); await page.locator("dia-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("dia-card").shadowRoot;
    // Se mide en reposo: el cubo se inclina al moverse.
    for (const animation of root.getAnimations()) animation.cancel();
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right || b.left < edge.left || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
    }).map((e) => e.className || `${e.tagName} ${e.textContent}`);
  });

  // Por la mañana: lo de esta noche, no lo de ayer.
  await show("12T10:00:00");
  assert.equal(await text(".date"), "Miércoles, 12 de mayo");
  assert.deepEqual([await text(".what small"), await text(".what b"), await text(".what span")], ["Esta noche", "Resto", "De 21:00 a 23:00 · faltan 11 h"]);
  assert.deepEqual(await texts(".day b"), ["12", "13", "14", "15", "16", "17", "18"]);
  assert.deepEqual(await page.locator("dia-card .marks").evaluateAll((m) => m.map((e) => e.children.length)), [1, 2, 1, 0, 2, 0, 2]);
  assert.match((await page.evaluate(() => window.paths))[0], /^calendars\/calendar\.basuras\?start=2027-05-11T.*&end=2027-05-21T/);
  assert.deepEqual(await texts(".person small"), ["En casa", "Fuera", "Trabajo"]);
  assert.equal(await text(".bar b"), "Lista de la compra");
  assert.equal(await text(".bar span"), "3 pendientes");
  assert.deepEqual(await texts(".item"), ["Leche", "Tomates", "Pilas AAA", "Pan"]);
  assert.deepEqual(await cut(), []);
  await shot("manana.png");

  // Tachar, desmarcar, añadir y limpiar.
  await page.locator("dia-card .item", { hasText: "Leche" }).click();
  assert.deepEqual(await calls(), [["todo.update_item", { entity_id: "todo.compra", item: "1", status: "completed" }]]);
  assert.equal(await text(".bar span"), "2 pendientes");
  await page.locator("dia-card .item", { hasText: "Pan" }).click();
  assert.deepEqual(await calls(), [["todo.update_item", { entity_id: "todo.compra", item: "2", status: "needs_action" }]]);
  await page.locator("dia-card input").fill("  Café ");
  await page.locator("dia-card input").press("Enter");
  assert.deepEqual(await calls(), [["todo.add_item", { entity_id: "todo.compra", item: "Café" }]]);
  assert.equal(await page.locator("dia-card input").inputValue(), "");
  await page.locator("dia-card .add").click();
  assert.deepEqual(await calls(), []);
  await page.locator("dia-card .clean").click();
  assert.deepEqual(await calls(), [["todo.remove_completed_items", { entity_id: "todo.compra" }]]);
  assert.ok(await page.locator("dia-card .clean").isHidden());

  // Lo que se está escribiendo no se pierde cuando llega un dato nuevo.
  await page.locator("dia-card input").fill("Hue");
  await page.evaluate(() => { window.card.hass = { ...window.hass }; window.push(); });
  assert.equal(await page.locator("dia-card input").inputValue(), "Hue");
  assert.ok(await page.evaluate(() => window.card.shadowRoot.activeElement?.tagName === "INPUT"));
  await page.locator("dia-card .person").first().click();
  assert.deepEqual(await page.evaluate(() => window.info), ["person.ana"]);
  await page.evaluate(() => window.card.remove());
  assert.equal(await page.evaluate(() => window.stopped), 1);

  // Mientras toca, y cuando ya ha pasado.
  await show("12T21:30:00");
  assert.deepEqual([await text(".what small"), await text(".what span")], ["Toca sacar ahora", "Hasta las 23:00"]);
  await show("12T23:10:00");
  assert.deepEqual([await text(".what small"), await text(".what b"), await text(".what span")], ["Mañana", "Envases y orgánica", "De 21:00 a 23:00"]);
  await shot("dos-cubos.png");
  await show("14T23:30:00");
  assert.equal(await text(".what small"), "Domingo");
  await show("12T10:00:00", CONFIG, { events: [{ summary: "Vidrio", start: { date: "2027-05-12" }, end: { date: "2027-05-13" } }] });
  assert.deepEqual([await text(".what small"), await text(".what b"), await text(".what span")], ["Hoy", "Vidrio", ""]);

  // Lista larga, fallo al guardar, sin datos y texto con HTML.
  const long = Array.from({ length: 9 }, (_, i) => ({ uid: `u${i}`, summary: i ? `Cosa ${i}` : "<img src=x onerror=window.pwn=1>", status: "needs_action" }));
  await show("12T10:00:00", CONFIG, { items: long, fail: true });
  assert.equal((await texts(".item")).length, 6);
  assert.equal(await text(".more"), "Ver 3 más");
  await page.locator("dia-card .more").click();
  assert.equal((await texts(".item")).length, 9);
  await page.locator("dia-card .item").nth(1).click();
  assert.equal(await text(".notice"), "No se ha podido cambiar la lista");
  assert.equal(await page.locator("dia-card .done").count(), 0);
  await page.locator("dia-card input").fill("Arroz");
  await page.locator("dia-card input").press("Enter");
  assert.equal(await page.locator("dia-card input").inputValue(), "Arroz");
  assert.equal(await page.evaluate(() => window.pwn), undefined);
  await show("12T10:00:00", { ...CONFIG, people: ["person.nadie"] }, { noCalendar: true, todo: "unavailable" });
  assert.equal(await text(".what b"), "Sin datos");
  assert.equal(await text(".bar span"), "Sin conexión");
  assert.equal(await text(".person small"), "Sin datos");
  await show("12T10:00:00", { list: "todo.compra" }, { items: [] });
  assert.equal(await text(".bar span"), "Todo hecho");
  assert.ok(await page.locator("dia-card .bins").isHidden());

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 900 });
  await show("13T10:00:00");
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("dia-card").setConfig({})), /al menos/);
  await assert.rejects(page.evaluate(() => document.createElement("dia-card").setConfig({ bins: "todo.x" })), /calendario/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
