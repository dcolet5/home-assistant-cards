/* home-assistant-cards · piscina-card
 * Tarjeta de piscina para Home Assistant. Sin dependencias ni compilación.
 */
const VERSION = "4.0.1";

const DEFAULTS = {
  name: "Piscina",
  ph_min: 7.2,
  ph_max: 7.6,
  target_hours: 8,
  stale_hours: 6,
  confirm_pump: true,
  surplus_min: 1500,
};

// Escala visible de la barra de pH. Fuera de ella la lectura se da por dudosa.
const PH_LOW = 6.4;
const PH_HIGH = 8.4;
const CONFIRM_MS = 4000;
// Indicador: arco de 270 grados y radio 84.
const TURN = 2 * Math.PI * 84;
const ARC = TURN * 0.75;

const ICONS = {
  pump: '<circle cx="12" cy="12" r="9"/><path d="M12 12c0-4 1-6 3.500-6.500M12 12c3.500 2 4.700 3.900 3.900 6.300M12 12c-3.500 2-5.700 1.900-7.400.2"/><circle cx="12" cy="12" r="1.400"/>',
  light: '<path d="M9 17.500c0-2.500-3-4-3-7.500a6 6 0 0 1 12 0c0 3.500-3 5-3 7.500zM10 21h4"/>',
  robot: '<rect x="4" y="9" width="16" height="8" rx="3"/><circle cx="7.500" cy="19" r="1.800"/><circle cx="16.500" cy="19" r="1.800"/><path d="M9 13h6M12 9V5M9.500 5h5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  power: '<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z"/>',
  energy: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  dose: '<path d="M9.500 3h5M10.500 3v6L5.500 18a2 2 0 0 0 1.800 3h9.400a2 2 0 0 0 1.800-3l-5-9V3M8 15h8"/>',
};

const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --panel: #ffffff0f;
    --cyan: #38bdf8; --violet: #a78bfa; --amber: #fbbf24; --green: #34d399; --red: #f87171; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; border-radius: 14px; }
  button:disabled { cursor: not-allowed; opacity: .5; }
  svg { display: block; }
  .root { position: relative; isolation: isolate; overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 16px;
    border-radius: inherit; box-shadow: inset 0 0 0 1px #38bdf82e; background: linear-gradient(145deg, #1a2535 0%, #2b374e 55%, #1e3547 100%);
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px;
    color: #f1f5f9; font-size: 14px; line-height: 1.300; }

  /* Luz de ambiente: solo se mueve con el motor en marcha. */
  .root::before { content: ""; position: absolute; z-index: -1; inset: -30%; opacity: .25; transition: opacity 1s;
    background: radial-gradient(circle at 32% 34%, #0ea5e9a6, transparent 34%), radial-gradient(circle at 72% 62%, #7c3aed8c, transparent 36%); }
  .pumping.root::before { opacity: 1; animation: drift 14s ease-in-out infinite alternate; }
  .root::after { content: ""; position: absolute; z-index: -1; inset: 0; opacity: 0; transition: opacity .8s;
    background: radial-gradient(circle at 50% 108%, #fbbf2480, transparent 52%); }
  .lit.root::after { opacity: 1; }
  @keyframes drift { from { transform: translate(-6%, -4%) rotate(0); } to { transform: translate(7%, 6%) rotate(24deg); } }

  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .head > div:first-child { min-width: 0; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .when { color: var(--muted); }
  .when.alert { color: var(--amber); font-weight: 600; }
  .status { flex: none; display: flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 99px; font-size: 13px; font-weight: 700; background: #94a3b82b; color: #cbd5e1; }
  .status::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
  .pumping .status { background: #34d3992b; color: #6ee7b7; }
  .pumping .status::before { animation: pulse 1.800s ease-out infinite; }
  @keyframes pulse { from { box-shadow: 0 0 0 0 #34d399b3; } to { box-shadow: 0 0 0 9px #34d39900; } }

  .main { display: flex; align-items: center; justify-content: center; gap: 14px; }
  .dial { position: relative; flex: none; width: 188px; height: 188px; }
  .dial > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .dial circle { fill: none; stroke-linecap: round; }
  .groove { stroke: #ffffff1c; stroke-width: 13; stroke-dasharray: ${ARC} ${TURN}; }
  .ticks { stroke: #ffffff40; stroke-width: 5; stroke-linecap: butt !important; }
  .arc { stroke: url(#piscina-arc); stroke-width: 13; stroke-dasharray: 0 ${TURN}; filter: drop-shadow(0 0 7px #38bdf8b3); transition: stroke-dasharray .9s ease-out; }
  .comet { display: none; stroke: #fff; stroke-width: 5; stroke-dasharray: 26 ${TURN}; filter: drop-shadow(0 0 5px #fff); }
  .pumping .comet { display: block; animation: run 3.200s ease-in-out infinite; }
  @keyframes run { from { stroke-dashoffset: 0; opacity: 0; } 15%, 80% { opacity: .9; } to { stroke-dashoffset: -${ARC - 26}; opacity: 0; } }
  .temp { position: absolute; inset: 44px 26px auto; text-align: center; }
  .temp b { display: block; font-size: 44px; line-height: 1; font-weight: 700; letter-spacing: -.03em; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .temp .unit { font-size: 19px; font-weight: 600; vertical-align: 15px; margin-left: 2px; letter-spacing: 0; }
  .temp .sub { display: block; text-wrap: balance; margin-top: 5px; font-size: 13px; color: var(--muted); }
  .temp.stale b { opacity: .55; }
  .temp.stale .sub { color: var(--amber); font-weight: 600; }
  .hours { position: absolute; left: 30px; right: 30px; bottom: 5px; text-align: center; }
  .hours b { display: block; font-size: 17px; font-weight: 700; color: #7dd3fc; font-variant-numeric: tabular-nums; }
  .hours span { font-size: 12px; color: var(--muted); }

  .metrics { flex: 1 1 0; min-width: 0; display: grid; gap: 8px; }
  .metric { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; padding: 8px; box-sizing: border-box; border-radius: 14px; background: var(--panel); }
  .metric svg { box-sizing: border-box; flex: none; width: 34px; height: 34px; padding: 7px; border-radius: 11px; color: var(--tone); background: color-mix(in srgb, var(--tone) 20%, transparent); }
  .metric > span { min-width: 0; }
  .metric b { display: block; font-size: 16px; line-height: 1.200; font-weight: 700; color: var(--tone); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .metric small { display: block; font-size: 12px; color: var(--muted); }
  .power { --tone: var(--amber); } .energy { --tone: var(--violet); } .dose { --tone: var(--green); }

  .panel { display: block; width: 100%; box-sizing: border-box; padding: 11px 13px; border-radius: 14px; background: var(--panel); }
  .line { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .ph { --tone: var(--green); }
  .ph.warn { --tone: var(--amber); }
  .ph.bad { --tone: var(--red); }
  .ph b { font-size: 18px; font-weight: 700; color: var(--tone); font-variant-numeric: tabular-nums; }
  .ph .note { padding: 3px 10px; border-radius: 99px; font-size: 13px; font-weight: 700; color: var(--tone); background: color-mix(in srgb, var(--tone) 18%, transparent); }
  .track { position: relative; height: 8px; margin-top: 10px; border-radius: 4px; }
  .pin { position: absolute; top: -4px; width: 8px; height: 16px; margin-left: -4px; border-radius: 4px; background: #fff; box-shadow: 0 0 0 3px #1a2535, 0 0 10px #fff9; transition: left .8s ease-out; }
  .limits { position: relative; height: 15px; margin-top: 7px; font-size: 12px; color: var(--muted); }
  .limits span { position: absolute; transform: translateX(-50%); }

  .day { position: relative; height: 12px; border-radius: 6px; background: #ffffff1c; }
  .day i { position: absolute; top: 0; bottom: 0; border-radius: 6px; background: linear-gradient(90deg, #38bdf8, #a78bfa); box-shadow: 0 0 10px #38bdf880; }
  .now { position: absolute; top: -4px; bottom: -4px; width: 4px; margin-left: -2px; border-radius: 2px; background: #fff; box-shadow: 0 0 0 2px #1a2535; }
  .plan .label { margin-bottom: 9px; font-size: 13px; color: var(--muted); }
  .clock { position: relative; height: 15px; margin-top: 7px; font-size: 12px; color: var(--muted); }
  .clock span { position: absolute; white-space: nowrap; transform: translateX(-50%); }
  .clock span:first-child { transform: none; }
  .clock span:last-child { transform: translateX(-100%); }

  .sunny { display: flex; align-items: center; gap: 10px; padding: 10px 13px; border-radius: 14px; font-weight: 700; color: #3a2300; background: linear-gradient(90deg, #fde047, #fbbf24); }
  .sunny svg { flex: none; width: 22px; height: 22px; }

  .actions { display: flex; gap: 8px; }
  .actions button { flex: 1 1 0; min-width: 0; padding: 8px 4px 7px; display: grid; justify-items: center; gap: 0; border-radius: 14px; background: var(--panel); transition: box-shadow .4s; }
  .actions svg { width: 20px; height: 20px; margin-bottom: 2px; color: #cbd5e1; }
  .actions .title { font-size: 13px; font-weight: 700; }
  .actions .state { font-size: 11.500px; color: var(--muted); text-align: center; }
  .actions .on svg, .actions .on .state, .actions .ask svg, .actions .ask .state { color: inherit; }
  .actions .pump.on { background: linear-gradient(135deg, #0369a1, #4f46e5); box-shadow: 0 4px 18px #0ea5e973; }
  .actions .light.on { background: linear-gradient(135deg, #fde047, #f59e0b); color: #3a2300; box-shadow: 0 4px 18px #fbbf2466; }
  .actions .robot.on { background: linear-gradient(135deg, #7c3aed, #a21caf); box-shadow: 0 4px 18px #a78bfa66; }
  .actions .pump.ask { background: linear-gradient(135deg, #c2410c, #be123c); box-shadow: 0 4px 18px #f8717166; }
  .actions .ask .state { font-weight: 700; }
  .actions .on.pump svg { animation: spin 2.500s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  [hidden] { display: none !important; }

  @container (max-width: 335px) {
    .root { padding: 14px; }
    .main { flex-direction: column; }
    .metrics { flex: none; width: 100%; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
    .metric { flex-direction: column; gap: 5px; text-align: center; }
    .metric b { font-size: 15px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .root::before, .status::before, .actions svg { animation: none !important; }
    .pumping .comet { display: none; }
    .arc, .pin { transition: none; }
  }
`;

const action = (key) => `<button class="${key}" data-toggle="${key}">${icon(key)}<span class="title">${LABELS[key]}</span><span class="state"></span></button>`;
const metric = (key, label) => `<button class="metric ${key}" data-info="${key}">${icon(key)}<span><b></b><small>${label}</small></span></button>`;

const TEMPLATE = () => `
  <style>${STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head">
        <div><div class="name"></div><div class="when" aria-live="polite"></div></div>
        <div class="status"></div>
      </div>
      <div class="main">
        <div class="dial">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <defs><linearGradient id="piscina-arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".55" stop-color="#60a5fa"/><stop offset="1" stop-color="#c084fc"/></linearGradient></defs>
            <g transform="rotate(135 100 100)">
              <circle class="ticks" cx="100" cy="100" r="70" pathLength="360" stroke-dasharray="${"1 8 ".repeat(30)}1 89"/>
              <circle class="groove" cx="100" cy="100" r="84"/><circle class="arc" cx="100" cy="100" r="84"/><circle class="comet" cx="100" cy="100" r="84"/>
            </g>
          </svg>
          <button class="temp" data-info="temperature"><b><span class="num"></span><span class="unit"></span></b><span class="sub"></span></button>
          <button class="hours" data-info="hours"><b></b><span></span></button>
        </div>
        <div class="metrics">${metric("power", "Consumo")}${metric("energy", "Gastado hoy")}${metric("dose", "pH-minus")}</div>
      </div>
      <div class="sunny" hidden>${icon("sun")}<span></span></div>
      <button class="ph panel" data-info="ph">
        <div class="line"><b></b><span class="note"></span></div>
        <div class="track"><div class="pin"></div></div>
        <div class="limits"><span class="min"></span><span class="max"></span></div>
      </button>
      <div class="plan panel">
        <div class="label">Horario del motor</div>
        <div class="day"><div class="slots"></div><div class="now"></div></div>
        <div class="clock">${[0, 6, 12, 18, 24].map((h) => `<span style="left:${(h / 24) * 100}%">${h}${h % 24 ? "" : " h"}</span>`).join("")}</div>
      </div>
      <div class="actions">${["pump", "light", "robot"].map(action).join("")}</div>
    </div>
  </ha-card>
`;

const LABELS = { pump: "Motor", light: "Luz", robot: "Robot" };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

class PiscinaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = TEMPLATE();
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
  }

  setConfig(config) {
    if (!config || !(config.pump || config.temperature || config.ph || config.hours)) {
      throw new Error("Indica al menos una entidad: pump, temperature, ph u hours");
    }
    const merged = { ...DEFAULTS, ...config };
    for (const key of ["ph_min", "ph_max", "target_hours", "stale_hours", "surplus_min"]) {
      merged[key] = Number(merged[key]);
      if (!Number.isFinite(merged[key])) throw new Error(`${key} tiene que ser un número`);
    }
    if (merged.ph_min >= merged.ph_max) throw new Error("ph_min tiene que ser menor que ph_max");
    if (merged.target_hours <= 0) throw new Error("target_hours tiene que ser mayor que 0");
    merged.windows = PiscinaCard._parseSchedule(merged.schedule);
    this._config = merged;
    this._render();
  }

  // "11:30-13:30" o varios tramos separados por comas. Admite cruzar la medianoche.
  static _parseSchedule(schedule) {
    if (!schedule) return [];
    return String(schedule).split(",").map((part) => {
      const m = part.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)\s*-\s*([01]?\d|2[0-3]):([0-5]\d)$/);
      if (!m) throw new Error('schedule tiene que ser como "11:30-13:30"');
      const [start, end] = [m[1] * 60 + Number(m[2]), m[3] * 60 + Number(m[4])];
      if (start === end) throw new Error("schedule: la hora de inicio y la de fin son iguales");
      return { start, end };
    });
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    // La antigüedad de los datos avanza aunque no llegue ningún cambio.
    this._timer = setInterval(() => this._render(), 60000);
    this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._askTimer);
    this._asking = false;
  }

  getCardSize() { return 10; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const find = (re) => Object.keys(hass?.states ?? {}).find((id) => re.test(id));
    return {
      pump: find(/^switch\..*(depuradora|pump|piscina|pool)/) ?? "",
      temperature: find(/^sensor\..*(piscina|pool).*temp/) ?? "",
    };
  }

  static getConfigForm() {
    const entity = (name, domain) => ({ name, selector: { entity: { filter: { domain } } } });
    const number = (name, min, max, step) => ({ name, selector: { number: { min, max, step, mode: "box" } } });
    const labels = {
      name: "Nombre", pump: "Motor", power: "Consumo del motor", light: "Luz", robot: "Robot limpiafondos",
      temperature: "Temperatura del agua", ph: "pH", energy: "Consumo del motor hoy (kWh)", dose: "Nivel de pH-minus", surplus: "Excedente solar (W)", hours: "Horas de depuradora hoy",
      ph_min: "pH mínimo ideal", ph_max: "pH máximo ideal", target_hours: "Horas objetivo al día",
      stale_hours: "Avisar si la temperatura no cambia en (horas)", confirm_pump: "Pedir confirmación al tocar el motor",
      schedule: "Horario del motor, p. ej. 11:30-13:30", surplus_min: "Avisar con un excedente desde (W)",
    };
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        entity("pump", ["switch", "input_boolean"]),
        entity("power", ["sensor"]),
        entity("light", ["light", "switch"]),
        entity("robot", ["switch", "vacuum"]),
        entity("temperature", ["sensor"]),
        entity("ph", ["sensor", "input_number"]),
        entity("hours", ["sensor"]),
        entity("energy", ["sensor"]),
        entity("surplus", ["sensor"]),
        entity("dose", ["sensor"]),
        { name: "schedule", selector: { text: {} } },
        number("ph_min", 6, 9, 0.1),
        number("ph_max", 6, 9, 0.1),
        number("target_hours", 0.5, 24, 0.5),
        number("stale_hours", 1, 168, 1),
        number("surplus_min", 100, 20000, 100),
        { name: "confirm_pump", selector: { boolean: {} } },
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  _state(key) {
    const id = this._config[key];
    return id ? this._hass.states[id] : undefined;
  }

  _number(key) {
    const raw = this._state(key)?.state;
    if (raw === undefined || raw === null || String(raw).trim() === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }

  _isOn(key) {
    const state = this._state(key)?.state;
    return state === "on" || state === "cleaning";
  }

  _format(value, digits) {
    const lang = this._hass.locale?.language || this._hass.language || "es";
    return new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(value);
  }

  _age(ms) {
    const hours = Math.floor(ms / 3600000);
    return hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} días`;
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const c = this._config;
    const pumping = this._isOn("pump");

    $(".root").classList.toggle("pumping", pumping);
    $(".name").textContent = c.name;

    this._renderTemperature($);
    this._renderPh($);
    this._renderHours($);
    this._renderPump($);
    this._renderMetrics($);
    this._renderSurplus($);
    for (const key of ["pump", "light", "robot"]) this._renderButton($, key);
    $(".root").classList.toggle("lit", this._isOn("light"));
    $(".dial").hidden = !(c.temperature || c.hours);
    $(".main").hidden = $(".dial").hidden && $(".metrics").hidden;
    $(".actions").hidden = !(c.pump || c.light || c.robot);
  }

  _renderTemperature($) {
    const box = $(".temp");
    box.hidden = !this._config.temperature;
    if (box.hidden) return;
    const value = this._number("temperature");
    const state = this._state("temperature");
    const age = state ? Date.now() - new Date(state.last_updated).getTime() : 0;
    const stale = value !== null && age > this._config.stale_hours * 3600000;
    box.classList.toggle("stale", stale || value === null);
    const unit = state?.attributes?.unit_of_measurement ?? "°C";
    $(".temp .num").textContent = value === null ? "—" : this._format(value, 1);
    $(".temp .unit").textContent = value === null ? "" : unit;
    $(".temp .sub").textContent =
      value === null ? "Agua sin datos" : stale ? `Sin cambios hace ${this._age(age)}` : "Agua";
  }

  _renderPh($) {
    const c = this._config;
    $(".ph").hidden = !c.ph;
    if (!c.ph) return;
    const value = this._number("ph");
    const pos = (n) => ((clamp(n, PH_LOW, PH_HIGH) - PH_LOW) / (PH_HIGH - PH_LOW)) * 100;
    // Ámbar hasta 0,2 fuera del ideal; rojo a partir de ahí.
    let [note, tone] = ["Correcto", ""];
    if (value === null) [note, tone] = ["Sin datos", "warn"];
    else if (value < PH_LOW || value > PH_HIGH) [note, tone] = ["Lectura dudosa", "bad"];
    else if (value < c.ph_min) [note, tone] = ["Bajo", c.ph_min - value > 0.2 ? "bad" : "warn"];
    else if (value > c.ph_max) [note, tone] = ["Alto", value - c.ph_max > 0.2 ? "bad" : "warn"];
    $(".ph").classList.toggle("warn", tone === "warn");
    $(".ph").classList.toggle("bad", tone === "bad");
    $(".ph b").textContent = value === null ? "pH —" : `pH ${this._format(value, 2)}`;
    $(".ph .note").textContent = note;
    $(".track").style.background = `linear-gradient(90deg, #ef4444, #fbbf24 ${pos(c.ph_min - 0.2)}%, #34d399 ${pos(c.ph_min)}%, #34d399 ${pos(c.ph_max)}%, #fbbf24 ${pos(c.ph_max + 0.2)}%, #ef4444)`;
    for (const key of ["min", "max"]) {
      $(`.limits .${key}`).textContent = this._format(c[`ph_${key}`], 1);
      $(`.limits .${key}`).style.left = `${pos(c[`ph_${key}`])}%`;
    }
    $(".pin").hidden = value === null;
    if (value !== null) $(".pin").style.left = `${pos(value)}%`;
  }

  _minutesNow() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: this._hass.config?.time_zone,
    }).formatToParts(new Date());
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    return get("hour") * 60 + get("minute");
  }

  _renderPump($) {
    const c = this._config;
    $(".status").hidden = !c.pump;
    const state = this._state("pump")?.state;
    const known = state === "on" || state === "off";
    if (!known) this._asking = false;
    $(".status").textContent = !known ? "Sin conexión" : state === "on" ? "En marcha" : "Parada";
    const plan = c.pump && known ? this._plan(state === "on") : { text: "", alert: false };
    $(".when").textContent = plan.text;
    $(".when").classList.toggle("alert", plan.alert);
    $(".when").hidden = !plan.text;

    $(".plan").hidden = !c.windows.length;
    if (!c.windows.length) return;
    // Un tramo que cruza la medianoche se pinta en dos trozos.
    const parts = c.windows.flatMap(({ start, end }) => (start < end ? [[start, end]] : [[start, 1440], [0, end]]));
    $(".slots").replaceChildren(...parts.map(([start, end]) => {
      const slot = document.createElement("i");
      slot.style.left = `${(start / 1440) * 100}%`;
      slot.style.width = `${((end - start) / 1440) * 100}%`;
      return slot;
    }));
    $(".now").style.left = `${(this._minutesNow() / 1440) * 100}%`;
  }

  _plan(on) {
    const windows = this._config.windows;
    if (!windows.length) return { text: "", alert: false };
    const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const now = this._minutesNow();
    const current = windows.find(({ start, end }) => (start < end ? now >= start && now < end : now >= start || now < end));
    if (current && on) return { text: `Hasta las ${clock(current.end)}`, alert: false };
    if (current) return { text: "Debería estar en marcha", alert: true };
    if (on) return { text: "Fuera de horario", alert: false };
    const wait = ({ start }) => (start - now + 1440) % 1440;
    const next = windows.reduce((a, b) => (wait(b) < wait(a) ? b : a));
    return { text: `Arranca ${next.start < now ? "mañana " : ""}a las ${clock(next.start)}`, alert: false };
  }

  _renderMetrics($) {
    const c = this._config;
    const show = (key, digits, unit, value = this._number(key)) => {
      $(`.metric.${key}`).hidden = !c[key];
      $(`.metric.${key} b`).textContent = value === null ? "—" : `${this._format(value, digits)} ${unit}`;
    };
    // Con el motor apagado algunos enchufes conservan el último consumo: se muestra 0.
    show("power", 0, "W", !c.pump || this._isOn("pump") ? this._number("power") : this._state("pump")?.state === "off" ? 0 : null);
    show("energy", 1, "kWh");
    show("dose", 2, this._state("dose")?.attributes?.unit_of_measurement ?? "");
    $(".metrics").hidden = !(c.power || c.energy || c.dose);
  }

  _renderSurplus($) {
    const watts = this._number("surplus");
    const good = this._state("pump")?.state === "off" && watts !== null && watts >= this._config.surplus_min;
    $(".sunny").hidden = !good;
    if (good) $(".sunny span").textContent = `Sobran ${this._format(watts, 0)} W de sol para depurar`;
  }

  _renderHours($) {
    const c = this._config;
    $(".hours").hidden = !c.hours;
    if (!c.hours) return;
    const value = this._number("hours");
    $(".hours b").textContent = value === null ? "—" : `${this._format(value, 1)} de ${this._format(c.target_hours, 1)} h`;
    $(".hours span").textContent = value === null ? "horas sin datos" : value >= c.target_hours ? "completado" : "depuradas";
    const done = value === null ? 0 : clamp(value / c.target_hours, 0, 1);
    $(".arc").style.strokeDasharray = `${ARC * done} ${TURN}`;
    $(".arc").style.opacity = done ? 1 : 0;
  }

  _renderButton($, key) {
    const button = $(`.actions .${key}`);
    button.hidden = !this._config[key];
    if (button.hidden) return;
    const state = this._state(key)?.state;
    const on = this._isOn(key);
    button.disabled = !state || state === "unavailable" || state === "unknown";
    const asking = key === "pump" && Boolean(this._asking);
    button.classList.toggle("on", on && !asking);
    button.classList.toggle("ask", asking);
    button.setAttribute("aria-pressed", String(on));
    const words = { pump: ["Encendido", "Apagado"], light: ["Encendida", "Apagada"], robot: ["Limpiando", "Parado"] }[key];
    button.querySelector(".state").textContent =
      asking ? (on ? "¿Apagar?" : "¿Encender?") : button.disabled ? "Sin conexión" : words[on ? 0 : 1];
  }

  _onClick(ev) {
    if (!this._config || !this._hass) return;
    const button = ev.target.closest?.("button");
    if (!button || button.disabled) return;
    if (button.dataset.info) {
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        bubbles: true, composed: true, detail: { entityId: this._config[button.dataset.info] },
      }));
      return;
    }
    const key = button.dataset.toggle;
    if (!key) return;
    if (key === "pump" && this._config.confirm_pump && !this._asking) {
      this._setAsking(true);
      return;
    }
    if (key === "pump") this._setAsking(false);
    this._toggle(key);
  }

  _setAsking(asking) {
    clearTimeout(this._askTimer);
    this._asking = asking;
    if (asking) this._askTimer = setTimeout(() => this._setAsking(false), CONFIRM_MS);
    this._render();
  }

  _toggle(key) {
    const entity_id = this._config[key];
    const on = this._isOn(key);
    if (entity_id.startsWith("vacuum.")) {
      this._hass.callService("vacuum", on ? "return_to_base" : "start", { entity_id });
    } else {
      this._hass.callService("homeassistant", on ? "turn_off" : "turn_on", { entity_id });
    }
  }
}

if (!customElements.get("piscina-card")) {
  customElements.define("piscina-card", PiscinaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "piscina-card",
    name: "Piscina",
    description: "Temperatura, pH, horas de depuradora y mandos.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`piscina-card ${VERSION}`);
}
