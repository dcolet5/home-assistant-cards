// Uso: node test/camaras-card.test.cjs [carpeta-para-capturas]   (necesita Playwright)
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const shots = process.argv[2];

// Escenas inventadas, para no usar imágenes de ninguna cámara real.
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
const grad = (id, a, b) => `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const SCENES = {
  entrada: wrap(`<defs>${grad("s", "#8fa9bf", "#d9dfe0")}${grad("g", "#8d8a84", "#5f5d5a")}</defs><rect width="640" height="360" fill="url(#s)"/><path d="M0 150 160 118 330 128 640 96V210H0z" fill="#5d7058"/><path d="M0 205 640 170V360H0z" fill="url(#g)"/><path d="M250 360 330 186 400 183 560 360z" fill="#a9a59d"/><path d="M0 120H118V262L0 290z" fill="#c9bfae"/><path d="M430 120H640V214L430 196z" fill="#b9ad9a"/><path d="M452 134h40v58l-40-3zM520 134h44v63l-44-4z" fill="#3c4753"/><path d="M118 172H250V200L118 214zM150 172v36M182 172v33M214 172v30" fill="none" stroke="#3a3f45" stroke-width="5"/>`),
  jardin: wrap(`<defs>${grad("s", "#a9c4d6", "#e6e9e2")}${grad("g", "#7f9a5e", "#4e6a3c")}</defs><rect width="640" height="360" fill="url(#s)"/><path d="M0 130Q90 80 180 122T390 108T640 126V200H0z" fill="#4c6547"/><rect y="180" width="640" height="180" fill="url(#g)"/><path d="M190 236 470 222 600 330 90 344z" fill="#cfc9bc"/><path d="M215 246 455 233 548 318 140 331z" fill="#3f93b5"/><path d="M520 60h14v150h-14z" fill="#5b4a3a"/><circle cx="527" cy="70" r="58" fill="#5a7a4a"/>`),
  garaje: wrap(`<defs>${grad("s", "#4a525c", "#2f353c")}</defs><rect width="640" height="360" fill="url(#s)"/><path d="M0 250 640 232V360H0z" fill="#6b7078"/><rect x="60" y="70" width="240" height="172" fill="#9aa1a9"/><path d="M60 104H300M60 138H300M60 172H300M60 206H300" stroke="#7b828b" stroke-width="3"/><path d="M356 236q8-52 46-56h84q34 6 54 40l44 10q8 24 0 40H350q-6-16 6-34z" fill="#a33f3a"/><path d="M404 192h70q20 6 36 28H384q6-22 20-28z" fill="#25303b"/><circle cx="398" cy="270" r="22" fill="#1c2229"/><circle cx="538" cy="268" r="22" fill="#1c2229"/>`),
};
const CAMERAS = [
  { entity: "camera.entrada", name: "Entrada", visitor: "binary_sensor.timbre", person: "binary_sensor.e_persona", vehicle: "binary_sensor.e_coche", motion: "binary_sensor.e_mov", aspect_ratio: "16:9" },
  { entity: "camera.jardin", name: "Jardín", person: "binary_sensor.j_persona", animal: "binary_sensor.j_animal", motion: "binary_sensor.j_mov", light: "light.foco" },
  { entity: "camera.garaje", name: "Garaje" },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let requests = 0;
  await page.route("http://casa.test/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><style>body{margin:0;padding:20px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#111827}</style><div id="host"></div>` });
    requests += 1;
    const scene = SCENES[url.pathname.split(".").at(-1)];
    return scene && url.searchParams.get("token") ? route.fulfill({ contentType: "image/svg+xml", body: scene }) : route.fulfill({ status: 500, body: "" });
  });
  await page.goto("http://casa.test/");
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement { connectedCallback() { this.style.display = "block"; } }));
  await page.addScriptTag({ path: path.join(__dirname, "../dist/home-assistant-cards.js") });

  const show = (states = {}, config = {}, opts = {}) => page.evaluate(async ({ states, config, opts, cameras }) => {
    const all = {};
    for (const name of ["entrada", "jardin", "garaje"]) all[`camera.${name}`] = { state: "idle", attributes: { friendly_name: name, supported_features: 2, entity_picture: `/api/camera_proxy/camera.${name}?token=abc` } };
    for (const id of ["timbre", "e_persona", "e_coche", "e_mov", "j_persona", "j_animal", "j_mov"]) all[`binary_sensor.${id}`] = { state: "off", attributes: {} };
    all["light.foco"] = { state: "off", attributes: {} };
    window.setStates = (changes) => {
      for (const [id, state] of Object.entries(changes)) all[id] = { ...all[id], state, attributes: state === "unavailable" ? {} : all[id].attributes };
      window.card.hass = { ...window.hass, states: { ...all } };
    };
    // Tramos en minutos antes de ahora: [empieza, dura].
    const past = opts.quiet ? {} : {
      timbre: [[610, 1]], e_persona: [[1190, 3], [820, 2], [612, 4], [95, 3]], e_coche: [[1188, 2], [400, 2]],
      e_mov: [[1191, 5], [1020, 1], [821, 4], [613, 6], [401, 4], [250, 1], [96, 5], [96.5, 0.2]], j_persona: [[700, 12], [300, 5]], j_animal: [[1300, 2], [180, 1]], j_mov: [[1301, 4], [900, 2], [701, 14], [301, 7], [181, 3]],
    };
    const now = Date.now() / 1000;
    window.info = []; window.calls = []; window.live = [];
    window.loadCardHelpers = opts.noLive ? undefined : async () => ({ createCardElement: (c) => {
      const el = document.createElement("div");
      window.live.push(c);
      el.setConfig = () => {};
      return el;
    } });
    window.hass = {
      locale: { language: "es" }, config: { time_zone: "Europe/Madrid" }, hassUrl: (p) => p,
      callService: (domain, service, data) => { window.calls.push([domain, service, data.entity_id]); return Promise.resolve(); },
      callWS: async (msg) => {
        if (opts.noHistory) throw new Error("sin historial");
        return Object.fromEntries(msg.entity_ids.map((id) => [id, [{ s: "off", lu: now - 86400 }, ...(past[id.split(".")[1]] ?? []).flatMap(([ago, long]) => [{ s: "on", lu: now - ago * 60 }, { s: "off", lu: now - (ago - long) * 60 }])]]));
      },
    };
    const card = (window.card = document.createElement("camaras-card"));
    card.addEventListener("hass-more-info", (e) => window.info.push(e.detail.entityId));
    card.setConfig({ cameras, ...config });
    document.querySelector("#host").replaceChildren(card);
    window.setStates(states);
    await new Promise((done) => setTimeout(done, 250));
  }, { states, config, opts, cameras: CAMERAS });
  const set = async (changes) => { await page.evaluate((c) => window.setStates(c), changes); await page.waitForTimeout(60); };
  const text = (sel) => page.locator(`camaras-card ${sel}`).innerText();
  const hidden = (sel) => page.locator(`camaras-card ${sel}`).isHidden();
  const click = (sel) => page.locator(`camaras-card ${sel}`).click();
  const shot = async (name) => { if (shots) { await page.waitForTimeout(400); await page.locator("camaras-card").screenshot({ path: path.join(shots, name) }); } };
  const cut = () => page.evaluate(() => {
    const root = document.querySelector("camaras-card").shadowRoot;
    const edge = root.querySelector(".root").getBoundingClientRect();
    return [...root.querySelectorAll(".root *")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width && !e.closest("svg") && !e.closest(".track") && (b.right > edge.right || b.left < edge.left || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline"));
    }).map((e) => e.className || e.tagName);
  });

  // Todo tranquilo: vídeo de la primera cámara y resumen del día.
  await show();
  assert.equal(await text(".status"), "Todo tranquilo");
  assert.equal(await text(".caption"), "Entrada\nPersona hace 1 h");
  assert.equal(await text(".badge"), "En directo");
  assert.deepEqual(await page.evaluate(() => window.live.map((c) => [c.entity, c.camera_view])), [["camera.entrada", "live"]]);
  assert.equal(await page.locator("camaras-card .thumb").count(), 3);
  assert.equal(await page.locator("camaras-card .row:visible").count(), 2);
  assert.equal((await text(".legend")).replace(/\s+/g, " "), "Timbre 1 Personas 6 Vehículos 2 Animales 2 Movimiento 12");
  assert.ok(await hidden(".message"));
  assert.ok(await hidden(".lamp"));
  assert.deepEqual(await cut(), []);
  await click(".open");
  assert.deepEqual(await page.evaluate(() => window.info), ["camera.entrada"]);
  await shot("tranquilo.png");

  // Elegir otra cámara, y su luz.
  await click(".thumb:nth-child(2)");
  assert.equal(await text(".caption b"), "Jardín");
  await click(".lamp");
  assert.deepEqual(await page.evaluate(() => window.calls), [["homeassistant", "toggle", "light.foco"]]);
  await set({ "light.foco": "on" });
  await shot("jardin.png");

  // Recién elegida una cámara, no se cambia sola; pero avisa.
  await set({ "binary_sensor.e_persona": "on" });
  assert.equal(await text(".caption b"), "Jardín");
  assert.equal(await text(".status"), "Persona · Entrada");

  // Sin haber tocado nada, pasa a la cámara donde llaman.
  await show({}, { cameras: [CAMERAS[1], CAMERAS[0], CAMERAS[2]] });
  assert.equal(await text(".caption b"), "Jardín");
  await set({ "binary_sensor.e_persona": "on", "binary_sensor.timbre": "on" });
  assert.equal(await text(".caption"), "Entrada\nLlaman al timbre ahora");
  assert.equal(await text(".status"), "Llaman al timbre · Entrada");
  await shot("timbre.png");
  await show({}, { cameras: [CAMERAS[1], CAMERAS[0]], follow: false });
  await set({ "binary_sensor.timbre": "on" });
  assert.equal(await text(".caption b"), "Jardín");

  // Una cámara caída, sin vídeo ni historial.
  await show({ "camera.garaje": "unavailable" }, {}, { noLive: true, noHistory: true });
  assert.equal(await text(".status"), "1 sin conexión");
  assert.equal(await text(".badge"), "Imagen cada 10 s");
  assert.equal(await text(".thumb:nth-child(3) small"), "Sin conexión");
  assert.ok(await hidden(".panel"));
  await click(".thumb:nth-child(3)");
  assert.equal(await text(".message"), "Sin conexión con la cámara");
  await shot("sin-conexion.png");
  await show({}, {}, { quiet: true });
  assert.equal(await text(".last"), "Sin detecciones");
  assert.equal(await text(".caption span"), "Nadie en las últimas 24 h");

  // Nombres con HTML y cámara que no envía imagen.
  await show({}, { cameras: [{ entity: "camera.nada", name: "<img src=x onerror=window.pwn=1>" }, "camera.jardin"] });
  assert.equal(await text(".thumb:nth-child(2) span"), "jardin");
  assert.equal(await page.evaluate(() => window.pwn), undefined);

  // Al quitarla deja de pedir imágenes; fuera de la pantalla no pone vídeo.
  await show({}, { refresh: 2 });
  await page.evaluate(() => document.querySelector("#host").replaceChildren());
  const before = requests;
  await page.waitForTimeout(2300);
  assert.equal(requests, before);
  await page.evaluate(() => { document.querySelector("#host").style.marginTop = "3000px"; });
  await show();
  assert.equal(await page.evaluate(() => window.live.length), 0);
  await page.evaluate(() => { document.querySelector("#host").style.marginTop = ""; });

  // Pide una foto nueva al verse, solo a la cámara que lo tiene puesto y sin repetir.
  const snap = { cameras: [CAMERAS[0], { ...CAMERAS[2], snapshot_action: "mi_camara.hacer_foto" }] };
  await show({}, snap);
  assert.deepEqual(await page.evaluate(() => window.calls), [["mi_camara", "hacer_foto", "camera.garaje"]]);
  const move = async (top) => { await page.evaluate((t) => { document.querySelector("#host").style.marginTop = t; }, top); await page.waitForTimeout(150); };
  await move("3000px");
  await move("");
  assert.equal(await page.evaluate(() => window.calls.length), 1);
  await move("920px"); // Justo debajo de la pantalla: cerca, pero sin verse.
  await show({}, snap);
  assert.equal(await page.evaluate(() => window.calls.length), 0);
  await move("");
  assert.equal(await page.evaluate(() => window.calls.length), 1);
  await show({ "camera.garaje": "unavailable" }, snap);
  assert.equal(await page.evaluate(() => window.calls.length), 0);
  await assert.rejects(page.evaluate(() => document.createElement("camaras-card").setConfig({ cameras: [{ entity: "camera.x", snapshot_action: "foto" }] })), /snapshot_action/);

  // Móvil estrecho.
  await page.setViewportSize({ width: 320, height: 900 });
  await show({ "binary_sensor.timbre": "on" }, { cameras: [{ ...CAMERAS[0], name: "Entrada principal de la casa" }, CAMERAS[1], CAMERAS[2]] });
  const clipped = (await cut()).filter((c) => !["status alert", "SPAN", "B"].includes(c)); // Estos se recortan con puntos suspensivos.
  assert.deepEqual(clipped, []);
  await shot("estrecha.png");

  await assert.rejects(page.evaluate(() => document.createElement("camaras-card").setConfig({ cameras: [] })), /cámara/);
  await assert.rejects(page.evaluate(() => document.createElement("camaras-card").setConfig({ cameras: ["light.x"] })), /camera/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
