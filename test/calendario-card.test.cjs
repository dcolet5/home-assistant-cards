// Uso: node test/calendario-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
// La mayúscula inicial la pone el estilo: aquí no se distingue.
const same = (a, b) => assert.equal(a.toLowerCase(), b.toLowerCase());
const { chromium } = require("playwright");
const shots = process.argv[2];

const timed = (day, from, to, summary, more = {}) => ({ uid: summary, summary, start: { dateTime: `2027-05-${day}T${from}:00+02:00` }, end: { dateTime: `2027-05-${day}T${to}:00+02:00` }, ...more });
const EVENTS = [
  timed("12", "17:00", "18:00", "Pediatra", { location: "Centro de salud", description: "Llevar la cartilla" }),
  timed("12", "20:30", "22:00", "Cena con amigos"), timed("17", "10:00", "10:30", "Renovación del seguro"), timed("20", "18:00", "19:00", "Fisio"),
  { uid: "v", summary: "Viaje a Lisboa", start: { date: "2027-05-28" }, end: { date: "2027-05-31" } }, timed("05", "09:00", "10:00", "Reunión"),
  { uid: "c", summary: "Cumpleaños de Ana", start: { date: "2027-06-09" }, end: { date: "2027-06-10" } },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, timezoneId: "America/New_York" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>`);
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  // Miércoles 12 de mayo de 2027, visto desde un móvil con otra zona horaria.
  const show = async (time, opts = {}) => {
    await page.clock.setFixedTime(new Date(`2027-05-${time}+02:00`));
    await page.evaluate(async ({ opts, events }) => {
      window.calls = []; window.paths = []; window.events = events;
      window.hass = {
        locale: { language: "es" }, config: { time_zone: "Europe/Madrid" },
        states: { "calendar.casa": { state: "off", attributes: { friendly_name: "Casa ", supported_features: opts.readonly ? 0 : 1 } }, "calendar.otro": { state: "off", attributes: { friendly_name: "Otro", supported_features: 1 } } },
        callApi: async (method, url) => { window.paths.push(url); if (opts.down || (opts.half && url.includes("otro"))) throw new Error("no"); return url.includes("otro") ? [] : window.events; },
        callService: async (...call) => { window.calls.push(call); if (opts.fail) throw new Error("no"); },
      };
      const card = window.card = document.createElement("calendario-card");
      card.setConfig(opts.config ?? { calendars: ["calendar.casa"] });
      document.querySelector("#host").replaceChildren(card);
      card.hass = window.hass;
      await new Promise((r) => setTimeout(r, 50));
    }, { opts, events: opts.events ?? EVENTS });
  };
  const at = (sel) => page.locator(`calendario-card ${sel}`);
  const text = (sel) => at(sel).innerText();
  const flat = async (sel) => (await text(sel)).replace(/\s+/g, " ").trim();
  const click = (sel) => at(sel).click();
  const hidden = (sel) => at(sel).isHidden();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(300); await at("ha-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("calendario-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && (b.right > edge.right + 0.5 || b.left < edge.left || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !["INPUT", "SELECT"].includes(e.tagName)));
    }).map((e) => e.className || e.tagName);
  });

  // Lo próximo, el mes y lo que viene después.
  await show("12T15:00:00");
  same(await flat(".hero"), "may 12 En 2 h Pediatra 17:00–18:00 · Centro de salud");
  assert.match(await at(".hero").getAttribute("class"), /soon/);
  same(await text(".month"), "mayo");
  assert.equal(await at(".day").count(), 42);
  assert.equal(await at(".day").first().getAttribute("data-day"), "2027-04-26");
  assert.equal(await at(".day.today").getAttribute("data-day"), "2027-05-12");
  assert.equal(await at("[data-day='2027-05-12'] .marks i").count(), 2);
  assert.equal(await at("[data-day='2027-05-30'] .marks i").count(), 1);
  assert.equal(await at("[data-day='2027-05-31'] .marks i").count(), 0);
  assert.equal(await at(".item").count(), 4);
  same(await flat(".item:nth-child(2)"), "Renovación del seguro lun, 17 may · 10:00–10:30 En 5 días");
  same(await flat(".item:nth-child(4)"), "Viaje a Lisboa vie, 28 may · Hasta el 30 may En 16 días");
  same(await text(".rest"), "Ver 1 más");
  assert.deepEqual(await cut(), []);
  await shot("mes.png");
  await click(".rest");
  assert.equal(await at(".item").count(), 5);

  // Un día, sus detalles y volver.
  await click("[data-day='2027-05-12']");
  same(await text(".title"), "miércoles, 12 de mayo");
  assert.equal(await at(".item").count(), 2);
  await click(".item:nth-child(1)");
  same(await text(".item .more"), "Centro de salud\nLlevar la cartilla");
  await shot("dia.png");
  await click("[data-day='2027-05-13']");
  same(await text(".empty"), "Nada este día");
  await click(".all");
  same(await text(".title"), "Después");

  // Otros meses piden sus fechas; «Hoy» vuelve.
  await click("[data-turn='-1']");
  same(await text(".month"), "abril");
  await page.waitForTimeout(50);
  assert.match(await page.evaluate(() => decodeURIComponent(window.paths.at(-1))), /start=2027-03-28T/);
  for (let i = 0; i < 9; i += 1) await click("[data-turn='1']");
  same(await text(".month"), "enero de 2028");
  await click(".now");
  same(await text(".month"), "mayo");
  assert.ok(await hidden(".now"));

  // En marcha.
  await show("12T17:30:00");
  assert.match(await flat(".hero"), /Ahora Pediatra/);
  assert.match(await at(".hero").getAttribute("class"), /live/);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelector(".gone i").style.width), "50%");
  await show("29T12:00:00");
  same(await flat(".hero"), "may 29 Hoy Viaje a Lisboa Hasta el 30 may");

  // Añadir: con hora, pasando de medianoche, y todo el día.
  await show("12T15:00:00", { config: { calendars: ["calendar.casa", { entity: "calendar.otro", name: "Trabajo" }] } });
  await click("[data-day='2027-05-31']");
  await click(".new");
  assert.equal(await at("[name=date]").inputValue(), "2027-05-31");
  assert.equal(await at("[name=time]").inputValue(), "16:00");
  await at("[name=title]").fill("  Cine  ");
  await at("[name=calendar]").selectOption("calendar.otro");
  await at("[name=time]").fill("23:30");
  assert.deepEqual(await cut(), []);
  await shot("nueva.png");
  await click(".save");
  assert.ok(await hidden("form"));
  same(await text(".title"), "lunes, 31 de mayo");
  await click(".new");
  await at("[name=title]").fill("Fiesta");
  await click("[name=all]");
  assert.ok(await hidden("[name=time]"));
  await click(".save");
  assert.deepEqual(await page.evaluate(() => window.calls), [
    ["calendar", "create_event", { entity_id: "calendar.otro", summary: "Cine", start_date_time: "2027-05-31 23:30:00", end_date_time: "2027-06-01 00:30:00" }],
    ["calendar", "create_event", { entity_id: "calendar.casa", summary: "Fiesta", start_date: "2027-05-31", end_date: "2027-06-01" }],
  ]);
  // Si falla, lo escrito no se pierde ni al llegar datos nuevos.
  await show("12T15:00:00", { fail: true });
  await click(".new");
  await at("[name=title]").fill("Cine");
  await click(".save");
  same(await text(".notice"), "No se ha podido guardar la cita");
  await page.evaluate(() => { window.card.hass = { ...window.hass }; });
  assert.equal(await at("[name=title]").inputValue(), "Cine");
  assert.ok(!(await hidden("form")));

  // Sin permiso, vacío, sin respuesta y con HTML en el título.
  await show("12T15:00:00", { readonly: true, events: [] });
  assert.ok(await hidden(".new"));
  same(await flat(".hero"), "may 12 miércoles Nada previsto");
  assert.ok(await hidden(".list"));
  await show("12T15:00:00", { down: true });
  same(await text(".notice"), "El calendario no responde");
  await show("12T15:00:00", { half: true, config: { calendars: ["calendar.casa", "calendar.otro"] } });
  same(await text(".notice"), "Un calendario no responde");
  assert.match(await flat(".hero"), /Pediatra/);
  await show("12T15:00:00", { events: [timed("12", "17:00", "18:00", "<img src=x onerror=window.pwn=1>"), timed("13", "17:00", "18:00", "<img src=x onerror=window.pwn=1>")] });
  assert.equal(await page.evaluate(() => window.pwn), undefined);

  // Con los colores del panel, oscuro y claro, sin hora de fin y con las notas a la vista.
  const plain = { name: "📅 Calendario", theme_colors: true, end_time: false, notes: true, calendars: [{ entity: "calendar.casa", color: "#3b82f6" }] };
  for (const [name, back, card, ink, soft] of [["oscuro", "#111111", "#1c1c1c", "#e1e1e1", "#9b9b9b"], ["claro", "#fafafa", "#ffffff", "#212121", "#727272"]]) {
    await page.evaluate(([back, card, ink, soft]) => { const s = document.documentElement.style; document.body.style.background = back; s.setProperty("--card-background-color", card); s.setProperty("--primary-text-color", ink); s.setProperty("--secondary-text-color", soft); }, [back, card, ink, soft]);
    await page.addStyleTag({ content: "ha-card { background: var(--card-background-color); }" });
    await show("12T15:00:00", { config: plain });
    same(await flat(".hero"), "may 12 En 2 h Pediatra 17:00 · Centro de salud · Llevar la cartilla");
    assert.equal(await at(".root").evaluate((e) => getComputedStyle(e).backgroundImage), "none");
    assert.equal(await at(".month").evaluate((e) => getComputedStyle(e).color), ink === "#e1e1e1" ? "rgb(225, 225, 225)" : "rgb(33, 33, 33)");
    await click("[data-day='2027-05-12']");
    assert.equal(await text(".item .more"), "Centro de salud\nLlevar la cartilla");
    await click(".all");
    assert.deepEqual(await cut(), []);
    await shot(`${name}.png`);
  }

  // Todas las tarjetas aceptan los colores del panel y vuelven a los suyos.
  const cards = { "piscina-card": { pump: "switch.x" }, "energia-card": { house: "sensor.x", solar: "sensor.y", grid_import: "sensor.z" }, "tiempo-card": { weather: "weather.x" }, "camaras-card": { cameras: ["camera.x"] }, "clima-card": { entity: "climate.x" }, "luces-card": { lights: ["light.x"] }, "dia-card": { list: "todo.x" }, "alarma-card": { entity: "alarm_control_panel.x" }, "salud-card": {}, "wifi-card": { router: "binary_sensor.x" }, "calendario-card": { calendars: ["calendar.x"] } };
  for (const [tag, config] of Object.entries(cards)) {
    assert.deepEqual(await page.evaluate(([tag, config]) => {
      const card = document.createElement(tag);
      return [true, false].map((theme_colors) => { card.setConfig({ ...config, theme_colors }); return card.classList.contains("plain"); }).concat(card.constructor.getConfigForm().schema.filter((f) => f.name === "theme_colors").length);
    }, [tag, config]), [true, false, 1], tag);
  }

  // Móvil estrecho, con el formulario abierto.
  await page.setViewportSize({ width: 320, height: 1000 });
  await show("12T15:00:00");
  await click(".new");
  assert.deepEqual(await cut(), []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("calendario-card").setConfig({})), /calendario/);
  await assert.rejects(page.evaluate(() => document.createElement("calendario-card").setConfig({ calendars: ["light.x"] })), /calendar/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
