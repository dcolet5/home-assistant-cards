/* home-assistant-cards · piscina-card, energia-card, tiempo-card, camaras-card, clima-card, luces-card, dia-card, alarma-card, salud-card, wifi-card, calendario-card y movil-card
 * Tarjetas para Home Assistant. Sin dependencias ni compilación.
 */
const VERSION = "15.4.0";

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
// Número con el formato del idioma de Home Assistant.
function formatNumber(hass, value, digits, fixed = false) {
  const lang = hass.locale?.language || hass.language || "es";
  return new Intl.NumberFormat(lang, { maximumFractionDigits: digits, minimumFractionDigits: fixed ? digits : 0 }).format(value);
}

// Minutos desde medianoche en la zona horaria de Home Assistant.
function minutesNow(hass) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: hass.config?.time_zone,
  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return get("hour") * 60 + get("minute");
}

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

// Opción theme_colors: los colores del tema de Home Assistant, claro u oscuro, en vez del azul noche.
const PLAIN_STYLE = `
  :host(.plain) { --bg: none; --ink: var(--primary-text-color, #e1e1e1); --text: var(--primary-text-color, #e1e1e1); --muted: var(--secondary-text-color, #9b9b9b);
    --paper: var(--ha-card-background, var(--card-background-color, #1c1c1c)); --cloud: var(--secondary-text-color, #9b9b9b); --air: var(--secondary-text-color, #9b9b9b); --blue: var(--primary-color, #03a9f4);
    --panel: color-mix(in srgb, var(--ink) 5%, transparent); }
  :host(.plain) ha-card { border-radius: var(--ha-card-border-radius, 12px); }
  :host(.plain) .root { box-shadow: none; }
  :host(.plain) :is(input, select) { color-scheme: inherit; }
`;
const applyTheme = (card, config) => card.classList.toggle("plain", Boolean(config.theme_colors));
const THEME_FIELD = { name: "theme_colors", selector: { boolean: {} } };

const STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --blue: #38bdf8; --amber: #fbbf24; --green: #34d399; --red: #f87171; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; border-radius: 14px; }
  button:disabled { cursor: not-allowed; opacity: .5; }
  svg { display: block; }
  .root { position: relative; overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 16px;
    border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent); background: var(--bg);
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px;
    color: var(--text); font-size: 14px; line-height: 1.300; }

  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .head > div:first-child { min-width: 0; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .when { color: var(--muted); }
  .when.alert { color: var(--amber); font-weight: 600; }
  .status { flex: none; display: flex; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 99px; font-size: 13px; font-weight: 600; background: var(--panel); color: var(--muted); }
  .status::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
  .pumping .status { background: #34d3992b; color: #6ee7b7; }
  .pumping .status::before { animation: pulse 1.800s ease-out infinite; }
  @keyframes pulse { from { box-shadow: 0 0 0 0 #34d399b3; } to { box-shadow: 0 0 0 9px #34d39900; } }

  .main { display: flex; align-items: center; justify-content: center; gap: 14px; }
  .dial { position: relative; flex: none; width: 188px; height: 188px; }
  .dial > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .dial circle { fill: none; stroke-linecap: round; }
  .groove { stroke: color-mix(in srgb, var(--ink) 11%, transparent); stroke-width: 13; stroke-dasharray: ${ARC} ${TURN}; }
  .ticks { stroke: color-mix(in srgb, var(--ink) 25%, transparent); stroke-width: 5; stroke-linecap: butt !important; }
  .arc { stroke: var(--blue); stroke-width: 13; stroke-dasharray: 0 ${TURN}; filter: drop-shadow(0 0 5px #38bdf880); transition: stroke-dasharray .9s ease-out; }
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
  .hours b { display: block; font-size: 17px; font-weight: 700; color: var(--blue); font-variant-numeric: tabular-nums; }
  .hours span { font-size: 12px; color: var(--muted); }

  .metrics { flex: 1 1 0; min-width: 0; display: grid; gap: 8px; }
  .metric { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; padding: 8px; box-sizing: border-box; border-radius: 14px; background: var(--panel); }
  .metric svg { box-sizing: border-box; flex: none; width: 34px; height: 34px; padding: 7px; border-radius: 11px; color: var(--tone); background: color-mix(in srgb, var(--tone) 20%, transparent); }
  .metric > span { min-width: 0; }
  .metric b { display: block; font-size: 16px; line-height: 1.200; font-weight: 700; color: var(--tone); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .metric small { display: block; font-size: 12px; color: var(--muted); }
  .power { --tone: var(--amber); } .energy { --tone: var(--blue); } .dose { --tone: var(--green); }

  .panel { display: block; width: 100%; box-sizing: border-box; padding: 11px 13px; border-radius: 14px; background: var(--panel); }
  .line { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .ph { --tone: var(--green); }
  .ph.warn { --tone: var(--amber); }
  .ph.bad { --tone: var(--red); }
  .ph b { font-size: 18px; font-weight: 700; color: var(--tone); font-variant-numeric: tabular-nums; }
  .ph .note { padding: 3px 10px; border-radius: 99px; font-size: 13px; font-weight: 700; color: var(--tone); background: color-mix(in srgb, var(--tone) 18%, transparent); }
  .track { position: relative; height: 8px; margin-top: 10px; border-radius: 4px; }
  .pin { position: absolute; top: -4px; width: 8px; height: 16px; margin-left: -4px; border-radius: 4px; background: #fff; box-shadow: 0 0 0 3px var(--paper); transition: left .8s ease-out; }
  .limits { position: relative; height: 15px; margin-top: 7px; font-size: 12px; color: var(--muted); }
  .limits span { position: absolute; transform: translateX(-50%); }

  .day { position: relative; height: 12px; border-radius: 6px; background: color-mix(in srgb, var(--ink) 11%, transparent); }
  .day i { position: absolute; top: 0; bottom: 0; border-radius: 6px; background: var(--blue); }
  .now { position: absolute; top: -4px; bottom: -4px; width: 4px; margin-left: -2px; border-radius: 2px; background: #fff; box-shadow: 0 0 0 2px var(--paper); }
  .plan .label { margin-bottom: 9px; font-size: 13px; color: var(--muted); }
  .clock { position: relative; height: 15px; margin-top: 7px; font-size: 12px; color: var(--muted); }
  .clock span { position: absolute; white-space: nowrap; transform: translateX(-50%); }
  .clock span:first-child { transform: none; }
  .clock span:last-child { transform: translateX(-100%); }

  .sunny { display: flex; align-items: center; gap: 10px; padding: 10px 13px; border-radius: 14px; font-weight: 600; color: var(--amber); background: #fbbf2426; }
  .sunny svg { flex: none; width: 22px; height: 22px; }

  .actions { display: flex; gap: 8px; }
  .actions button { flex: 1 1 0; min-width: 0; padding: 8px 4px 7px; display: grid; justify-items: center; gap: 0; border-radius: 14px; background: var(--panel); transition: background .4s; }
  .actions svg { width: 20px; height: 20px; margin-bottom: 2px; color: #cbd5e1; }
  .actions .title { font-size: 13px; font-weight: 700; }
  .actions .state { font-size: 11.500px; color: var(--muted); text-align: center; }
  .actions .on svg, .actions .on .state, .actions .ask svg, .actions .ask .state { color: inherit; }
  .actions .on, .actions .ask { color: var(--tone); background: color-mix(in srgb, var(--tone) 20%, transparent); }
  .actions .pump { --tone: var(--blue); } .actions .light { --tone: var(--amber); } .actions .robot { --tone: var(--green); }
  .actions .ask { --tone: #fb923c !important; }
  .actions .ask .state { font-weight: 700; }
  .actions .on.pump svg { animation: spin 2.500s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  [hidden] { display: none !important; }

${PLAIN_STYLE}
  @container (max-width: 335px) {
    .root { padding: 14px; }
    .main { flex-direction: column; }
    .metrics { flex: none; width: 100%; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
    .metric { flex-direction: column; gap: 5px; text-align: center; }
    .metric b { font-size: 15px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .status::before, .actions svg { animation: none !important; }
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
    applyTheme(this, this._config);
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
      theme_colors: "Colores del panel", name: "Nombre", pump: "Motor", power: "Consumo del motor", light: "Luz", robot: "Robot limpiafondos",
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
        THEME_FIELD,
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

  _format(value, digits) { return formatNumber(this._hass, value, digits); }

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
    $(".now").style.left = `${(minutesNow(this._hass) / 1440) * 100}%`;
  }

  _plan(on) {
    const windows = this._config.windows;
    if (!windows.length) return { text: "", alert: false };
    const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const now = minutesNow(this._hass);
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

/* ---------------------------------------------------------------- energia-card */

const RING = 2 * Math.PI * 58;
// Punto del anillo (en vueltas desde arriba) donde llega cada cable: placas a la izquierda, red a la derecha.
const RING_ENTRY = 40 / 360;
// Por debajo de estos vatios se considera que no pasa energía.
const IDLE_W = 10;
const CHART_MS = 5 * 60000;
const ENERGY_ICONS = {
  sun: ICONS.sun,
  grid: '<path d="M8 21 11 3h2l3 18M6 8h12M7 12.500h10M9.500 12.500 15.300 17M14.500 12.500 8.700 17"/>',
  home: '<path d="M4 11.500 12 4.500l8 7M6.500 10v9.500h11V10"/>',
};
const energyIcon = (key) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ENERGY_ICONS[key]}</svg>`;

// Olas de 26 de largo y el doble de ancho que la bola, para que el vaivén no tenga costuras.
const wave = (y, h) => `M-26 ${y}${`q6.500 ${-h} 13 0t13 0`.repeat(4)}V54H-26Z`;
const POOL_ART = `<svg class="pool" viewBox="0 0 52 52" aria-hidden="true">
  <defs><linearGradient id="energia-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#0e7490"/></linearGradient></defs>
  <path class="back" d="${wave(27, 5)}"/>
  <path class="ladder" d="M19 42V16.500a4 4 0 0 1 8 0M31 42V16.500a4 4 0 0 1 8 0M19 22.500H31M19 29H31"/>
  <path class="front" d="${wave(32, 5)}"/>
</svg>`;

const ENERGY_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e);
    --solar: #fbbf24; --grid: #38bdf8; --home: var(--text); --extra: #2dd4bf; --good: #6ee7b7; --warn: #fb923c; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--home); outline-offset: 2px; border-radius: 14px; }
  svg { display: block; }
  .root { position: relative; isolation: isolate; overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 16px;
    border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent); background: var(--bg);
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }

  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .head > div:first-child { min-width: 0; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .summary { color: var(--muted); }
  .share { flex: none; padding: 6px 12px; border-radius: 99px; font-size: 13px; font-weight: 700; color: #cbd5e1; background: #94a3b82b; }
  .sunny .share { color: var(--solar); background: color-mix(in srgb, var(--solar) 16%, transparent); }

  .stage { position: relative; width: 100%; max-width: 420px; margin: 0 auto; aspect-ratio: 348 / 218; }
  .stage > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .stage path { fill: none; stroke-linecap: round; }
  .wire { stroke: color-mix(in srgb, var(--ink) 12%, transparent); stroke-width: 3; }
  .flow { opacity: 0; stroke-width: 3; transition: opacity .6s; }
  .dots { opacity: 0; stroke: #fff; stroke-width: 5; stroke-dasharray: 0 25; }
  .on.flow { opacity: .75; }
  .on.dots { opacity: 1; animation: travel 2.600s linear infinite; }
  .on.dots.mid { animation-duration: 1.700s; }
  .on.dots.high { animation-duration: 1s; }
  @keyframes travel { to { stroke-dashoffset: -50; } }
  .solar-home, .solar-grid { stroke: var(--solar); } .grid-home { stroke: var(--grid); } .home-extra { stroke: var(--extra); }
  .dots { stroke: #fff; }
  .ring { fill: none; stroke-width: 10; }
  .ring.base { stroke: color-mix(in srgb, var(--ink) 11%, transparent); }
  .ring.s { stroke: var(--solar); filter: drop-shadow(0 0 5px color-mix(in srgb, var(--solar) 50%, transparent)); }
  .ring.g { stroke: var(--grid); filter: drop-shadow(0 0 5px color-mix(in srgb, var(--grid) 50%, transparent)); }
  .ring.s, .ring.g { transition: stroke-dasharray .9s ease-out, stroke-dashoffset .9s ease-out; }

  .node { position: absolute; top: 0; width: 27%; display: grid; justify-items: center; text-align: center; }
  .node svg, .node i { box-sizing: border-box; width: 52px; height: 52px; padding: 13px; border-radius: 50%; color: var(--tone); background: color-mix(in srgb, var(--tone) 12%, #162132); border: 2px solid color-mix(in srgb, var(--tone) 55%, transparent); transition: box-shadow .6s; }
  .node i { display: grid; place-items: center; --mdc-icon-size: 24px; }
  .node.live svg, .node.live i { border-color: var(--tone); box-shadow: 0 0 18px color-mix(in srgb, var(--tone) 55%, transparent); }
  .node b { margin-top: 5px; font-size: 17px; line-height: 1.200; font-weight: 700; color: var(--tone); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .node small { font-size: 12px; color: var(--muted); }
  .node.solar { left: 0; --tone: var(--solar); }
  .node.grid { right: 0; --tone: var(--grid); }
  .node.extra { right: 0; top: 56%; --tone: var(--extra); }
  .node.extra:not(.live) { --tone: #94a3b8; }
  .node.extra i.water { padding: 0; overflow: hidden; }
  .node.extra i.water > svg { width: 100%; height: 100%; padding: 0; border: 0; border-radius: 0; background: none; box-shadow: none; }
  .pool .back { fill: #2dd4bf; opacity: .4; }
  .pool .front { fill: url(#energia-agua); opacity: .88; }
  .pool .ladder { stroke: #f0fdfa; stroke-width: 2.400; }
  .node.extra:not(.live) .pool { opacity: .5; filter: saturate(.45); }
  .live .pool .front { animation: swell 3.200s linear infinite; }
  .live .pool .back { animation: swell 5s linear infinite reverse; }
  @keyframes swell { to { transform: translateX(26px); } }
  .node.extra small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .house { position: absolute; left: 50%; top: 69.700%; transform: translate(-50%, -50%); display: grid; justify-items: center; text-align: center; }
  .house svg { width: 22px; height: 22px; color: var(--home); }
  .house b { font-size: 21px; line-height: 1.150; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .house small { font-size: 12px; color: var(--muted); }

  .devices { display: flex; flex-wrap: wrap; gap: 8px; }
  .devices button { flex: 1 1 130px; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 8px 11px; border-radius: 12px; background: var(--panel); }
  .devices ha-icon { flex: none; --mdc-icon-size: 20px; color: var(--home); }
  .devices span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .devices b { font-variant-numeric: tabular-nums; white-space: nowrap; }

  .panel { padding: 12px 13px; border-radius: 14px; background: var(--panel); min-width: 0; }
  .line { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .label { font-size: 13px; color: var(--muted); }
  .today .line b { font-size: 22px; line-height: 1.200; font-weight: 700; color: var(--solar); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .versus { font-size: 13px; font-weight: 600; text-align: right; }
  .versus.good { color: var(--good); }
  .chart { position: relative; margin-top: 10px; }
  .chart > svg { width: 100%; height: 84px; overflow: visible; }
  .chart .area { fill: url(#energia-area); }
  .chart .prod { fill: none; stroke: var(--solar); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
  .chart .used { fill: none; stroke: var(--home); stroke-width: 1.500; vector-effect: non-scaling-stroke; stroke-linejoin: round; opacity: .85; }
  .chart .now { position: absolute; top: 0; height: 84px; width: 1px; background: color-mix(in srgb, var(--ink) 35%, transparent); }
  .hours { position: relative; height: 15px; margin-top: 5px; font-size: 12px; color: var(--muted); }
  .hours span { position: absolute; white-space: nowrap; transform: translateX(-50%); }
  .hours span:first-child { transform: none; }
  .hours span:last-child { transform: translateX(-100%); }
  .legend { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 14px; margin-top: 8px; font-size: 12px; color: var(--muted); }
  .key::before { content: ""; display: inline-block; width: 12px; height: 3px; margin-right: 6px; border-radius: 2px; vertical-align: middle; background: var(--c); }
  .past b { color: var(--text); }

  .array { display: flex; align-items: flex-end; gap: 5px; height: 46px; margin-top: 10px; }
  .array i { flex: 1; min-width: 0; height: 100%; display: flex; align-items: flex-end; border-radius: 5px; background: color-mix(in srgb, var(--ink) 7%, transparent); overflow: hidden; }
  .array i::before { content: ""; width: 100%; height: var(--h); border-radius: 5px; background: var(--solar); opacity: .9; transition: height .8s ease-out; }
  .array i.low { box-shadow: 0 0 0 2px var(--warn); }
  .array i.low::before { background: var(--warn); }
  .state { font-size: 13px; font-weight: 600; text-align: right; }
  .state.good { color: var(--good); }
  .state.warn { color: var(--warn); }

  .money { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; text-align: center; }
  .money b { display: block; font-size: 17px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .money .plus b { color: var(--good); }
  .money .minus b { color: var(--warn); }
  .money small { font-size: 12px; color: var(--muted); }
  .foot { margin-top: 8px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 14px; font-size: 12px; color: var(--muted); }
  [hidden] { display: none !important; }

${PLAIN_STYLE}
  @container (max-width: 335px) {
    .root { padding: 14px; }
    .node svg, .node i { width: 42px; height: 42px; padding: 10px; }
    .node i { --mdc-icon-size: 20px; }
    .node.extra { top: 52%; }
    .node b { font-size: 14px; margin-top: 3px; }
    .house svg { width: 16px; height: 16px; }
    .house b { font-size: 15px; }
    .money { gap: 4px; }
    .money b { font-size: 15px; }
    .cash { padding-left: 8px; padding-right: 8px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .on.dots, .live .pool path { animation: none; }
    .ring, .array i::before { transition: none !important; }
  }
`;

const WIRES = {
  "solar-home": "M76 34 C118 42 122 62 134 104",
  "solar-grid": "M76 24 C130 6 218 6 272 24",
  "grid-home": "M272 34 C230 42 226 62 214 104",
  "home-extra": "M237 150 L290 147",
};

const ENERGY_TEMPLATE = () => `
  <style>${ENERGY_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head">
        <div><div class="name"></div><div class="summary"></div></div>
        <div class="share"></div>
      </div>
      <div class="stage">
        <svg viewBox="0 0 348 218" aria-hidden="true">
          ${Object.entries(WIRES).map(([key, d]) => `<path class="wire" data-wire="${key}" d="${d}"/><path class="flow ${key}" d="${d}"/><path class="dots ${key}" d="${d}" pathLength="${key === "home-extra" ? 50 : 100}"/>`).join("")}
          <g transform="rotate(-90 174 152)">
            ${["base", "s", "g"].map((part) => `<circle class="ring ${part}" cx="174" cy="152" r="58"/>`).join("")}
          </g>
        </svg>
        <button class="node solar">${energyIcon("sun")}<b></b><small>Placas</small></button>
        <button class="node grid">${energyIcon("grid")}<b></b><small></small></button>
        <button class="node extra" hidden><i><ha-icon></ha-icon></i><b></b><small></small></button>
        <button class="house">${energyIcon("home")}<b></b><small>Casa</small></button>
      </div>
      <div class="devices"></div>
      <div class="panel today">
        <div class="line"><div><div class="label">Producido hoy</div><b></b></div><div class="versus"></div></div>
        <div class="chart" hidden>
          <svg viewBox="0 0 288 100" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="energia-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--solar)" stop-opacity=".45"/><stop offset="1" stop-color="var(--solar)" stop-opacity=".02"/></linearGradient></defs>
            <path class="area"/><path class="prod"/><path class="used"/>
          </svg>
          <div class="now"></div>
          <div class="hours">${[0, 6, 12, 18, 24].map((h) => `<span style="left:${(h / 24) * 100}%">${h}${h % 24 ? "" : " h"}</span>`).join("")}</div>
          <div class="legend"><span><span class="key" style="--c:var(--solar)">Placas</span></span><span class="usedkey"><span class="key" style="--c:var(--home)">Casa</span></span><span class="peak"></span></div>
        </div>
        <div class="legend past"><span class="yesterday"></span><span class="week"></span></div>
      </div>
      <div class="panel panels">
        <div class="line"><span class="label">Paneles hoy</span><span class="state"></span></div>
        <div class="array"></div>
      </div>
      <div class="panel cash">
        <div class="money">
          <div class="sold"><b></b><small>Compensado</small></div>
          <div class="paid"><b></b><small>Pagado</small></div>
          <div class="balance"><b></b><small>Balance</small></div>
        </div>
        <div class="foot"><span class="since"></span><span class="fossil"></span></div>
      </div>
    </div>
  </ha-card>
`;

class EnergiaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = ENERGY_TEMPLATE();
    this.shadowRoot.addEventListener("click", (ev) => {
      const entityId = ev.target.closest?.("button")?.dataset.entity;
      if (!entityId) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
    });
  }

  setConfig(config) {
    if (!config?.solar) throw new Error("Indica al menos la entidad solar (potencia de las placas)");
    const list = (key) => {
      const value = config[key] ?? [];
      if (!Array.isArray(value)) throw new Error(`${key} tiene que ser una lista`);
      return value.map((item) => (typeof item === "string" ? { entity: item } : item));
    };
    this._config = { name: "Energía", ...config, panels: list("panels"), devices: list("devices") };
    applyTheme(this, this._config);
    for (const item of [...this._config.panels, ...this._config.devices]) {
      if (!item?.entity) throw new Error("Cada panel y cada aparato necesita su entity");
    }
    if (this._config.devices.filter((d) => d.bubble).length > 1) throw new Error("Solo un aparato puede llevar bubble");
    this._chart = null;
    this._chartAt = 0;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._render(), 60000);
    this._render();
  }

  disconnectedCallback() { clearInterval(this._timer); }

  getCardSize() { return 12; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const find = (re) => Object.keys(hass?.states ?? {}).find((id) => re.test(id));
    return {
      solar: find(/^sensor\..*(power_production|solar.*power|pv_power)$/) ?? "",
      house: find(/^sensor\..*(power_consumption|house.*power|load_power)$/) ?? "",
    };
  }

  static getConfigForm() {
    const labels = {
      theme_colors: "Colores del panel", name: "Nombre", solar: "Potencia de las placas", house: "Consumo de la casa", grid_import: "Potencia comprada a la red",
      grid_export: "Potencia enviada a la red", panels: "Energía de hoy de cada panel", today: "Producido hoy (si no hay paneles)",
      yesterday: "Producido ayer", week: "Producido esta semana", earned: "Dinero compensado", paid: "Dinero pagado",
      fossil: "Origen fósil de la red (%)",
    };
    const sensor = (multiple) => ({ entity: { multiple, filter: { domain: "sensor" } } });
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        ...["solar", "house", "grid_import", "grid_export"].map((name) => ({ name, selector: sensor(false) })),
        { name: "panels", selector: sensor(true) },
        ...["today", "yesterday", "week", "earned", "paid", "fossil"].map((name) => ({ name, selector: sensor(false) })),
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  // Valor numérico en la unidad base: W, Wh o la que tenga el sensor.
  _read(id) {
    const state = id ? this._hass.states[id] : undefined;
    const raw = state?.state;
    if (raw === undefined || raw === null || String(raw).trim() === "" || !Number.isFinite(Number(raw))) return null;
    const scale = { kW: 1e3, MW: 1e6, kWh: 1e3, MWh: 1e6 }[state.attributes?.unit_of_measurement] ?? 1;
    return Number(raw) * scale;
  }

  _format(value, digits, fixed = false) { return formatNumber(this._hass, value, digits, fixed); }

  _watts(w) {
    if (w === null) return "—";
    return w >= 1000 ? `${this._format(w / 1000, w >= 10000 ? 1 : 2)} kW` : `${this._format(w, 0)} W`;
  }

  _kwh(wh) { return wh === null ? "—" : `${this._format(wh / 1000, wh >= 100000 ? 0 : 1)} kWh`; }

  // Lo que falte se deduce de lo demás; los valores negativos son ruido del medidor.
  _flows() {
    const c = this._config;
    const get = (key) => { const v = this._read(c[key]); return v === null ? null : Math.max(0, v); };
    const solar = get("solar");
    let house = get("house");
    let bought = get("grid_import");
    let sold = get("grid_export");
    if (solar !== null && house !== null) {
      bought ??= c.grid_import ? null : Math.max(0, house - solar);
      sold ??= c.grid_export ? null : Math.max(0, solar - house);
    }
    if (house === null && !c.house && solar !== null && bought !== null) house = Math.max(0, solar + bought - (sold ?? 0));
    const own = solar === null || house === null ? null : Math.min(house, Math.max(0, solar - (sold ?? 0)));
    return { solar, house, bought, sold, own };
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $(".name").textContent = this._config.name;
    this._renderFlows($);
    this._renderDevices($);
    this._renderToday($);
    this._renderPanels($);
    this._renderCash($);
    this._loadChart();
  }

  _renderFlows($) {
    const c = this._config;
    const { solar, house, bought, sold, own } = this._flows();
    const active = (w) => w !== null && w >= IDLE_W;
    const selling = active(sold) && sold >= (bought ?? 0);
    const buying = !selling && active(bought);
    $(".root").classList.toggle("sunny", active(solar));
    $(".root").classList.toggle("selling", selling);
    $(".root").classList.toggle("buying", buying);

    $(".node.solar b").textContent = this._watts(solar);
    $(".node.solar").classList.toggle("live", active(solar));
    $(".node.solar").dataset.entity = c.solar;
    const known = bought !== null || sold !== null;
    $(".node.grid b").textContent = known ? this._watts(selling ? sold : bought ?? 0) : "—";
    $(".node.grid small").textContent = selling ? "A la red" : buying ? "De la red" : "Red";
    $(".node.grid").classList.toggle("live", selling || buying);
    $(".node.grid").dataset.entity = (selling ? c.grid_export : c.grid_import) || "";
    $(".house b").textContent = this._watts(house);
    $(".house").dataset.entity = c.house || "";

    const flows = { "solar-home": own, "solar-grid": sold, "grid-home": bought };
    for (const [key, w] of Object.entries(flows)) {
      $(`.flow.${key}`).classList.toggle("on", active(w));
      $(`.dots.${key}`).classList.toggle("on", active(w));
      $(`.dots.${key}`).classList.toggle("mid", w >= 500 && w < 2000);
      $(`.dots.${key}`).classList.toggle("high", w >= 2000);
    }

    const share = own !== null && house >= IDLE_W ? clamp(own / house, 0, 1) : null;
    const arc = (sel, part, offset) => {
      $(sel).style.strokeDasharray = `${RING * part} ${RING * (1 - part)}`;
      $(sel).style.strokeDashoffset = -RING * offset;
      $(sel).style.opacity = part > 0.005 ? 1 : 0;
    };
    // Cada color cubre siempre la entrada de su cable; si es un tramo corto, se centra en ella.
    const sun = share ?? 0;
    const net = share === null ? 0 : 1 - share;
    const border = Math.min(0, sun / 2 - RING_ENTRY) + Math.max(0, RING_ENTRY - net / 2);
    arc(".ring.s", sun, border - sun);
    arc(".ring.g", net, border);
    $(".share").hidden = share === null;
    $(".share").textContent = `${this._format((share ?? 0) * 100, 0)} % solar`;

    $(".summary").textContent =
      solar === null && house === null ? "Sin datos de las placas"
        : selling ? "Sobra sol: va a la red"
        : buying && active(own) ? "Sol y red a la vez"
        : buying ? "Todo viene de la red"
        : active(own) ? "La casa va solo con el sol" : "";
  }

  // Algunos enchufes conservan el último consumo al apagarse: manda el interruptor.
  _deviceWatts(device) {
    const power = device.switch ? this._hass.states[device.switch]?.state : "on";
    return power === "on" ? this._read(device.entity) : power === "off" ? 0 : null;
  }

  // El aparato con «bubble» tiene su propia bola, siempre a la vista aunque esté parado.
  _renderBubble($) {
    const device = this._config.devices.find((d) => d.bubble);
    const watts = device ? this._deviceWatts(device) : null;
    const on = watts !== null && watts >= IDLE_W;
    $(".node.extra").hidden = !device;
    $('[data-wire="home-extra"]').style.display = device ? "" : "none";
    $(".flow.home-extra").classList.toggle("on", on);
    $(".dots.home-extra").classList.toggle("on", on);
    $(".dots.home-extra").classList.toggle("mid", watts >= 500 && watts < 2000);
    $(".dots.home-extra").classList.toggle("high", watts >= 2000);
    if (!device) return;
    $(".node.extra").classList.toggle("live", on);
    $(".node.extra").dataset.entity = device.entity;
    const water = device.bubble === "pool";
    const badge = $(".node.extra i");
    if (badge.classList.contains("water") !== water) {
      badge.classList.toggle("water", water);
      badge.innerHTML = water ? POOL_ART : "<ha-icon></ha-icon>";
    }
    badge.querySelector("ha-icon")?.setAttribute("icon", device.icon || "mdi:power-plug");
    $(".node.extra b").textContent = this._watts(watts);
    $(".node.extra small").textContent = this._deviceName(device);
  }

  _deviceName(device) { return device.name || this._hass.states[device.entity]?.attributes?.friendly_name || device.entity; }

  _renderDevices($) {
    this._renderBubble($);
    const rows = this._config.devices.filter((d) => !d.bubble).flatMap((device) => {
      const watts = this._deviceWatts(device);
      return watts !== null && watts >= 1 ? [{ device, watts }] : [];
    });
    $(".devices").hidden = !rows.length;
    // Solo se rehace si cambia la lista, para no perder un toque a medias.
    const signature = JSON.stringify(rows.map((r) => r.device));
    if (signature !== this._deviceSignature) {
      this._deviceSignature = signature;
      $(".devices").replaceChildren(...rows.map(({ device }) => {
        const button = document.createElement("button");
        button.dataset.entity = device.entity;
        const symbol = document.createElement("ha-icon");
        symbol.setAttribute("icon", device.icon || "mdi:power-plug");
        const name = document.createElement("span");
        name.textContent = this._deviceName(device);
        button.append(symbol, name, document.createElement("b"));
        return button;
      }));
    }
    rows.forEach(({ watts }, i) => { $(".devices").children[i].lastChild.textContent = this._watts(watts); });
  }

  // Con sensores de Enphase, los de ayer, la semana y el estado salen del nombre del de hoy.
  _sibling(id, period) {
    return id.includes("today_s_energy_production") ? id.replace("today_s_energy_production", `${period}_energy_production`) : null;
  }

  _total(key, period) {
    const c = this._config;
    if (c[key]) return this._read(c[key]);
    const ids = c.panels.map((p) => (period ? p[key] ?? this._sibling(p.entity, period) : p.entity));
    const values = ids.map((id) => this._read(id)).filter((v) => v !== null);
    // Con algún panel sin datos la suma engañaría.
    return values.length && values.length === ids.length ? values.reduce((a, b) => a + b, 0) : null;
  }

  _renderToday($) {
    const c = this._config;
    const has = Boolean(c.today || c.panels.length);
    const today = has ? this._total("today") : null;
    const yesterday = this._total("yesterday", "yesterday_s");
    const week = this._total("week", "this_week_s");
    $(".today .line").hidden = !has;
    $(".today b").textContent = this._kwh(today);
    const versus = $(".versus");
    const ratio = today !== null && yesterday ? today / yesterday : null;
    versus.textContent = ratio === null || ratio < 0.01 ? "" : ratio >= 1 ? "Ya supera a ayer" : `${this._format(Math.floor(ratio * 100), 0)} % de ayer`;
    versus.classList.toggle("good", ratio !== null && ratio >= 1);
    const fact = (sel, label, value) => {
      $(sel).hidden = value === null;
      const strong = document.createElement("b");
      strong.textContent = this._kwh(value);
      $(sel).replaceChildren(`${label} `, strong);
    };
    fact(".yesterday", "Ayer", yesterday);
    fact(".week", "Esta semana", week);
    $(".past").hidden = yesterday === null && week === null;
    this._renderChart($);
    $(".today").hidden = !has && $(".chart").hidden;
  }

  _renderPanels($) {
    const panels = this._config.panels;
    $(".panels").hidden = !panels.length;
    if (!panels.length) return;
    const values = panels.map((p) => this._read(p.entity));
    const known = values.filter((v) => v !== null).sort((a, b) => a - b);
    const max = Math.max(1, ...known);
    const median = known.length ? known[Math.floor(known.length / 2)] : 0;
    // Un panel avisa si lleva menos de la mitad que los demás, con el día ya empezado.
    const low = values.map((v) => v === null || (median >= 100 && v < median / 2));
    const box = $(".array");
    if (box.children.length !== panels.length) box.replaceChildren(...panels.map(() => document.createElement("i")));
    values.forEach((v, i) => {
      const bar = box.children[i];
      bar.style.setProperty("--h", `${v ? Math.max(6, (v / max) * 100) : 0}%`);
      bar.classList.toggle("low", low[i]);
      bar.title = `Panel ${i + 1}: ${v === null ? "sin datos" : `${this._format(v, 0)} Wh`}`;
    });
    const bad = low.flatMap((isLow, i) => (isLow ? [i] : []));
    const text = !known.length ? "Sin datos"
      : bad.length > 1 ? `Revisar ${bad.length} paneles`
      : bad.length ? (values[bad[0]] === null ? `Panel ${bad[0] + 1} sin datos` : `Panel ${bad[0] + 1} rinde poco`)
      : max < 100 ? "Aún sin sol suficiente" : `Los ${panels.length} van bien`;
    $(".panels .state").textContent = text;
    $(".panels .state").classList.toggle("warn", bad.length > 0);
    $(".panels .state").classList.toggle("good", !bad.length && max >= 100);
  }

  _renderCash($) {
    const c = this._config;
    const earned = this._read(c.earned);
    const paid = this._read(c.paid);
    const fossil = this._read(c.fossil);
    const euros = (v, sign = "") => (v === null ? "—" : `${sign}${this._format(v, 2, true)} €`);
    $(".sold").hidden = !c.earned;
    $(".paid").hidden = !c.paid;
    $(".balance").hidden = !(c.earned && c.paid);
    $(".money").hidden = !(c.earned || c.paid);
    $(".sold b").textContent = euros(earned);
    $(".paid b").textContent = euros(paid);
    const balance = earned === null || paid === null ? null : Math.round((earned - paid) * 100) / 100;
    $(".balance b").textContent = euros(balance, balance > 0 ? "+" : "");
    $(".balance").classList.toggle("plus", balance !== null && balance >= 0);
    $(".balance").classList.toggle("minus", balance !== null && balance < 0);
    const reset = this._hass.states[c.paid]?.attributes?.last_reset ?? this._hass.states[c.earned]?.attributes?.last_reset;
    $(".since").textContent = reset ? this._since(new Date(reset)) : "";
    $(".fossil").textContent = fossil === null ? "" : `Red: ${this._format(fossil, 0)} % de origen fósil`;
    $(".foot").hidden = !reset && fossil === null;
    $(".cash").hidden = $(".money").hidden && $(".foot").hidden;
  }

  _since(date) {
    if (Number.isNaN(date.getTime())) return "";
    const timeZone = this._hass.config?.time_zone;
    const day = (d) => d.toLocaleDateString("en-CA", { timeZone });
    const time = date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone });
    if (day(date) === day(new Date())) return `Desde hoy a las ${time}`;
    if (day(date) === day(new Date(Date.now() - 86400000))) return `Desde ayer a las ${time}`;
    return `Desde el ${date.toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone })}`;
  }

  _dayStart() { return Math.floor(Date.now() / 60000) * 60000 - minutesNow(this._hass) * 60000; }

  async _loadChart() {
    const now = Date.now();
    if (!this.isConnected || !this._hass.callWS || now - this._chartAt < CHART_MS) return;
    this._chartAt = now;
    const { solar, house } = this._config;
    const start = this._dayStart();
    try {
      const data = await this._hass.callWS({
        type: "recorder/statistics_during_period", start_time: new Date(start).toISOString(),
        statistic_ids: [solar, house].filter(Boolean), period: "5minute", types: ["mean"], units: { power: "W" },
      });
      // Si entretanto cambió la configuración, esta respuesta ya no vale.
      if (this._config.solar !== solar || this._config.house !== house) return;
      const points = (id) => (data?.[id] ?? []).filter((p) => Number.isFinite(p.mean))
        .map((p) => [(new Date(p.start).getTime() - start) / 60000, Math.max(0, p.mean)]);
      this._chart = { start, solar: points(solar), house: points(house) };
    } catch {
      this._chart = null; // Sin estadísticas no hay gráfica; el resto de la tarjeta sigue.
    }
    this._render();
  }

  _renderChart($) {
    const chart = this._chart;
    const show = Boolean(chart && chart.start === this._dayStart() && chart.solar.length + chart.house.length > 1);
    $(".chart").hidden = !show;
    if (!show) return;
    // Media de 15 minutos: se lee mejor que el dibujo de cada pico.
    const smooth = (points) => {
      const slots = new Map();
      for (const [m, w] of points) {
        const key = Math.floor(m / 15);
        slots.set(key, [...(slots.get(key) ?? []), w]);
      }
      return [...slots].map(([key, ws]) => [key * 3 + 1.5, ws.reduce((a, b) => a + b, 0) / ws.length]);
    };
    const solar = smooth(chart.solar);
    const house = smooth(chart.house);
    const top = Math.max(500, ...solar.map((p) => p[1]), ...house.map((p) => p[1])) * 1.05;
    const line = (points) => points.map(([x, w], i) => `${i ? "L" : "M"}${x} ${(100 - (w / top) * 100).toFixed(1)}`).join("");
    $(".prod").setAttribute("d", line(solar));
    $(".used").setAttribute("d", line(house));
    $(".area").setAttribute("d", solar.length ? `${line(solar)}L${solar.at(-1)[0]} 100L${solar[0][0]} 100Z` : "");
    $(".chart .now").style.left = `${(minutesNow(this._hass) / 1440) * 100}%`;
    $(".usedkey").hidden = !house.length;
    const best = Math.max(0, ...solar.map((p) => p[1]));
    $(".peak").textContent = best >= IDLE_W ? `Máximo solar ${this._watts(best)}` : "";
  }
}

if (!customElements.get("energia-card")) {
  customElements.define("energia-card", EnergiaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "energia-card",
    name: "Energía solar",
    description: "Placas, casa y red en directo, producción del día, paneles y dinero.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`energia-card ${VERSION}`);
}

/* ---------------------------------------------------------------- tiempo-card */

const HOUR_MS = 3600000;
const CONDITIONS = {
  "clear-night": ["Despejado", "moon"], sunny: ["Soleado", "sun"], partlycloudy: ["Nubes y claros", "sun cloud"],
  cloudy: ["Nublado", "cloud"], fog: ["Niebla", "cloud fog"], rainy: ["Lluvia", "cloud rain"], pouring: ["Lluvia fuerte", "cloud rain more"],
  lightning: ["Tormenta", "cloud bolt"], "lightning-rainy": ["Tormenta con lluvia", "cloud bolt rain"], snowy: ["Nieve", "cloud snow"],
  "snowy-rainy": ["Aguanieve", "cloud rain snow"], hail: ["Granizo", "cloud snow"], windy: ["Viento", "wind"],
  "windy-variant": ["Viento y nubes", "cloud wind"], exceptional: ["Tiempo extremo", "alert"],
};
const SKY = {
  sun: '<g class="i-sun"><circle cx="12" cy="12" r="4.200"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600 18 18M18 6l-1.400 1.400M7.400 16.600 6 18"/></g>',
  smallsun: '<g class="i-sun"><path d="M5.300 11.200a4 4 0 1 1 7.300-3.300M8.500 2v1.300M2.600 8.400h1.300M4.300 4.200l.9.9M12.700 4.200l-.9.9"/></g>',
  moon: '<path class="i-moon" d="M19.500 14.200A8 8 0 1 1 9.800 4.500a6.500 6.500 0 0 0 9.700 9.700z"/>',
  cloud: '<path class="i-cloud" d="M7.500 17.500a3.800 3.800 0 0 1-.3-7.600 5.300 5.300 0 0 1 10.200 1.200 3.250 3.250 0 0 1-.4 6.400z"/>',
  fog: '<path class="i-fog" d="M5 20.300h9M16.500 20.300H19"/>',
  rain: '<path class="i-rain" d="M9 19.800 8.200 22M13 19.800l-.8 2.200M17 19.800l-.8 2.200"/>',
  snow: '<path class="i-snow" d="M8.500 20.800h.01M12.500 21.800h.01M16.500 20.800h.01"/>',
  bolt: '<path class="i-bolt" d="m13 12.500-2.500 4h3L11.300 21"/>',
  wind: '<path class="i-wind" d="M3 9h11a2.500 2.500 0 1 0-2.400-3.200M3 13h15a2.500 2.500 0 1 1-2.400 3.200M3 17h8"/>',
  alert: '<path class="i-bolt" d="M12 4 3 19.500h18zM12 10v4.500M12 17v.01"/>',
};
const skyIcon = (condition) => {
  const parts = (CONDITIONS[condition]?.[1] ?? "cloud").split(" ");
  const body = parts.map((part) => SKY[part === "sun" && parts.length > 1 ? "smallsun" : part] ?? "").join("");
  return `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
};

// Color de una temperatura: azul con frío, ámbar con calor.
const HEAT = [[0, [96, 165, 250]], [12, [125, 211, 252]], [20, [253, 230, 138]], [27, [251, 191, 36]], [36, [251, 146, 60]]];
const heat = (t) => {
  const i = clamp(HEAT.findIndex(([limit]) => t <= limit), -1, HEAT.length - 1);
  if (i === 0) return `rgb(${HEAT[0][1]})`;
  if (i < 0) return `rgb(${HEAT.at(-1)[1]})`;
  const [[t0, c0], [t1, c1]] = [HEAT[i - 1], HEAT[i]];
  return `rgb(${c0.map((v, k) => Math.round(v + ((c1[k] - v) * (t - t0)) / (t1 - t0)))})`;
};

const WINDS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];

const WEATHER_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --sun: #fbbf24; --blue: #38bdf8; --warn: #fb923c; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; border-radius: 14px; }
  svg { display: block; }
  .root { position: relative; overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 16px;
    border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent); background: var(--bg);
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }
  .i-sun, .i-bolt { stroke: var(--sun); } .i-moon { stroke: #fde68a; } .i-cloud { stroke: var(--cloud); }
  .i-rain { stroke: var(--blue); } .i-snow { stroke: #e0f2fe; stroke-width: 2.600; } .i-fog, .i-wind { stroke: #94a3b8; }

  .hero { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .now { flex: 1; min-width: 0; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .temp { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
  .temp svg { flex: none; width: 52px; height: 52px; }
  .temp b { font-size: 46px; line-height: 1; font-weight: 700; letter-spacing: -.03em; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .cond { margin-top: 8px; font-size: 16px; font-weight: 600; }
  .range { color: var(--muted); font-variant-numeric: tabular-nums; }
  .temp .i-sun { transform-origin: 12px 12px; animation: turn 40s linear infinite; }
  .temp .i-cloud ~ .i-sun, .temp .i-sun:has(~ .i-cloud) { animation: none; }
  .temp .i-cloud, .temp .i-fog { animation: drift 7s ease-in-out infinite alternate; }
  .temp .i-rain { animation: fall 1.200s linear infinite; }
  .temp .i-bolt { animation: flash 4s linear infinite; }
  @keyframes turn { to { transform: rotate(360deg); } }
  @keyframes drift { from { transform: translateX(-.6px); } to { transform: translateX(.9px); } }
  @keyframes fall { from { transform: translate(.5px, -1.500px); opacity: 0; } 40% { opacity: 1; } to { transform: translate(-.4px, 1px); opacity: 0; } }
  @keyframes flash { 0%, 88%, 94% { opacity: 1; } 91%, 97% { opacity: .25; } }

  .compass { position: relative; flex: none; width: 138px; height: 138px; }
  .compass > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .rose { fill: color-mix(in srgb, var(--ink) 3%, transparent); stroke: color-mix(in srgb, var(--ink) 11%, transparent); stroke-width: 1.500; }
  .marks { fill: none; stroke: color-mix(in srgb, var(--ink) 30%, transparent); stroke-width: 5; }
  .compass text { fill: var(--muted); font-size: 11px; font-weight: 600; text-anchor: middle; dominant-baseline: central; }
  .compass text.north { fill: var(--text); }
  .vane { transform-origin: 70px 70px; transition: transform 1s ease-out; }
  .vane .tip { fill: var(--blue); filter: drop-shadow(0 0 4px #38bdf8b3); }
  .breeze path { fill: none; stroke: var(--blue); stroke-width: 2; stroke-linecap: round; stroke-dasharray: 14 26; opacity: .4; animation: blow 3s linear infinite; }
  .breeze.mid path { animation-duration: 1.700s; } .breeze.high path { animation-duration: .8s; opacity: .7; }
  @keyframes blow { to { stroke-dashoffset: -80; } }
  .speed { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; text-align: center; }
  .speed b { font-size: 24px; line-height: 1.100; font-weight: 700; font-variant-numeric: tabular-nums; }
  .speed small { font-size: 12px; color: var(--muted); }

  .notice { padding: 9px 13px; border-radius: 12px; font-weight: 600; color: var(--warn); background: color-mix(in srgb, var(--warn) 14%, transparent); }

  .facts { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
  .facts button { padding: 10px 4px; border-radius: 14px; background: var(--panel); text-align: center; }
  .facts small { display: block; font-size: 12px; color: var(--muted); }
  .facts b { display: block; margin: 1px 0; font-size: 17px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }

  .facts b span { font-size: 12px; font-weight: 600; }

  .panel { padding: 12px 13px; border-radius: 14px; background: var(--panel); min-width: 0; }
  .line { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .label { font-size: 13px; color: var(--muted); }
  .rainy { font-size: 13px; font-weight: 600; text-align: right; }
  .rainy.wet { color: var(--blue); }
  .chart { position: relative; height: 92px; margin-top: 24px; }
  .chart svg { width: 100%; height: 100%; overflow: visible; }
  .chart .curve { fill: none; stroke: url(#tiempo-heat); stroke-width: 3; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; }
  .chart .fill { fill: url(#tiempo-heat); opacity: .13; }
  .chart rect { fill: var(--blue); opacity: .75; }
  .peaks span { position: absolute; transform: translate(-50%, -100%); margin-top: -7px; font-size: 13px; font-weight: 700; white-space: nowrap; }
  .peaks i { position: absolute; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--text); box-shadow: 0 0 0 3px var(--paper); }
  .ticks { position: relative; height: 15px; margin-top: 6px; font-size: 12px; color: var(--muted); }
  .ticks span { position: absolute; white-space: nowrap; transform: translateX(-50%); }
  .ticks span:first-child { transform: none; }
  .ticks span:last-child { transform: translateX(-100%); }

  .days { display: grid; gap: 7px; }
  .day { display: grid; grid-template-columns: 38px 26px 50px 30px minmax(0, 1fr) 30px; align-items: center; gap: 6px; font-variant-numeric: tabular-nums; }
  .day svg { width: 26px; height: 26px; }
  .day .when { font-weight: 600; text-transform: capitalize; }
  .day .mm { font-size: 12px; color: var(--blue); white-space: nowrap; }
  .day .lo { color: var(--muted); text-align: right; } .day .hi { font-weight: 700; text-align: right; }
  .bar { position: relative; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--ink) 8%, transparent); }
  .bar i { position: absolute; top: 0; bottom: 0; border-radius: 3px; }
  [hidden] { display: none !important; }

${PLAIN_STYLE}
  @container (max-width: 335px) {
    .root { padding: 14px; }
    .temp { gap: 4px; }
    .temp svg { width: 32px; height: 32px; }
    .temp b { font-size: 28px; }
    .cond { font-size: 14px; }
    .day .mm { font-size: 11px; }
    .compass { width: 112px; height: 112px; }
    .speed b { font-size: 20px; }
    .facts { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .day { grid-template-columns: 34px 24px 48px 26px minmax(0, 1fr) 26px; gap: 4px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .temp svg *, .breeze path { animation: none !important; }
    .vane { transition: none; }
  }
`;

const WEATHER_TEMPLATE = () => `
  <style>${WEATHER_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="hero">
        <button class="now">
          <div class="name"></div>
          <div class="temp"><span class="icon"></span><b></b></div>
          <div class="cond"></div>
          <div class="range"></div>
        </button>
        <button class="compass">
          <svg viewBox="0 0 140 140" aria-hidden="true">
            <defs><clipPath id="tiempo-rose"><path clip-rule="evenodd" d="M20 70a50 50 0 1 0 100 0a50 50 0 1 0-100 0zM36 70a34 34 0 1 0 68 0a34 34 0 1 0-68 0z"/></clipPath></defs>
            <circle class="rose" cx="70" cy="70" r="67"/>
            <circle class="marks" cx="70" cy="70" r="63" pathLength="360" stroke-dasharray="0 29.500 1 29 1 29.500"/>
            <text class="north" x="70" y="13">N</text><text x="127" y="70">E</text><text x="70" y="127">S</text><text x="13" y="70">O</text>
            <g clip-path="url(#tiempo-rose)"><g class="vane breeze"><path d="M30 10V130"/><path d="M42 -6V134"/><path d="M98 4V136"/><path d="M110 -2V130"/></g></g>
            <g class="vane arrow"><path class="tip" d="M70 37 61 20q9 5 18 0z"/></g>
          </svg>
          <div class="speed"><b></b><small class="unit"></small><small class="from"></small></div>
        </button>
      </div>
      <div class="notice" hidden></div>
      <div class="facts">
        <button class="gust"><small>Racha máx.</small><b></b><small>hoy</small></button>
        <button class="hum"><small>Humedad</small><b></b><small class="note"></small></button>
        <button class="pres"><small>Presión</small><b></b><small class="note"></small></button>
        <button class="rain"><small>Lluvia</small><b></b><small>hoy</small></button>
      </div>
      <div class="panel hourly" hidden>
        <div class="line"><span class="label"></span><span class="rainy"></span></div>
        <div class="chart">
          <svg viewBox="0 0 240 100" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="tiempo-heat" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"></linearGradient></defs>
            <g class="bars"></g><path class="fill"/><path class="curve"/>
          </svg>
          <div class="peaks"></div>
        </div>
        <div class="ticks"></div>
      </div>
      <div class="panel days" hidden></div>
    </div>
  </ha-card>
`;

const WEATHER_SENSORS = ["temperature", "temperature_min", "temperature_max", "humidity", "pressure", "wind_speed", "wind_bearing", "wind_gust", "rain"];

class TiempoCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = WEATHER_TEMPLATE();
    this._forecasts = {};
    this.shadowRoot.addEventListener("click", (ev) => {
      const entityId = ev.target.closest?.("button")?.dataset.entity;
      if (!entityId) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
    });
  }

  setConfig(config) {
    if (!config?.weather && !config?.temperature) throw new Error("Indica una entidad en weather o en temperature");
    const merged = { name: "El tiempo", days: 5, stale_hours: 4, ...config };
    for (const key of ["days", "stale_hours"]) {
      merged[key] = Number(merged[key]);
      if (!Number.isFinite(merged[key])) throw new Error(`${key} tiene que ser un número`);
    }
    this._config = merged;
    applyTheme(this, this._config);
    this._trend = null;
    this._trendAt = 0;
    this._stop();
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._render(), 60000);
    this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._stop();
  }

  getCardSize() { return 11; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    return { weather: Object.keys(hass?.states ?? {}).find((id) => id.startsWith("weather.")) ?? "" };
  }

  static getConfigForm() {
    const labels = {
      theme_colors: "Colores del panel", name: "Nombre", weather: "Tiempo actual", forecast: "Previsión (si es otra entidad)", temperature: "Temperatura", temperature_min: "Mínima de hoy",
      temperature_max: "Máxima de hoy", humidity: "Humedad", pressure: "Presión", wind_speed: "Viento", wind_bearing: "Dirección del viento",
      wind_gust: "Racha máxima de hoy", rain: "Lluvia de hoy", days: "Días de previsión", stale_hours: "Avisar si la estación no cambia en (horas)",
    };
    const entity = (name, domain) => ({ name, selector: { entity: { filter: { domain } } } });
    const number = (name, min, max) => ({ name, selector: { number: { min, max, step: 1, mode: "box" } } });
    return {
      schema: [
        { name: "name", selector: { text: {} } }, entity("weather", "weather"), entity("forecast", "weather"),
        ...WEATHER_SENSORS.map((name) => entity(name, "sensor")), number("days", 0, 10), number("stale_hours", 1, 168),
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- previsión ---- */

  _stop() {
    this._subscription = null;
    for (const unsub of this._unsubs ?? []) unsub.then((off) => off?.()).catch(() => {});
    this._unsubs = [];
    this._forecasts = {};
  }

  _subscribe() {
    const id = this._config.forecast || this._config.weather;
    if (this._subscription || !id || !this.isConnected || !this._hass.connection || !this._hass.states[id]) return;
    const token = (this._subscription = {});
    this._unsubs = ["hourly", "daily"].map((type) => {
      const pending = this._hass.connection.subscribeMessage((event) => {
        if (this._subscription !== token) return;
        this._forecasts[type] = event.forecast ?? [];
        this._render();
      }, { type: "weather/subscribe_forecast", forecast_type: type, entity_id: id });
      pending.catch(() => {}); // Hay servicios sin previsión por horas o por días.
      return pending;
    });
  }

  // Cambio de presión en las últimas 3 horas.
  async _loadTrend() {
    const id = this._config.pressure;
    const now = Date.now();
    if (!id || !this.isConnected || !this._hass.callWS || now - this._trendAt < 10 * 60000) return;
    this._trendAt = now;
    try {
      const data = await this._hass.callWS({
        type: "recorder/statistics_during_period", start_time: new Date(now - 3 * HOUR_MS).toISOString(),
        statistic_ids: [id], period: "5minute", types: ["mean"], units: { pressure: "hPa" },
      });
      if (this._config.pressure !== id) return;
      const points = (data?.[id] ?? []).filter((p) => Number.isFinite(p.mean));
      // Hacen falta al menos dos horas para hablar de tendencia.
      this._trend = points.length >= 24 ? points.at(-1).mean - points[0].mean : null;
    } catch {
      this._trend = null;
    }
    this._render();
  }

  /* ---- lectura ---- */

  // Primero el sensor propio; si no está configurado, el dato de la entidad weather.
  _get(key) {
    const c = this._config;
    const weather = this._hass.states[c.weather];
    const state = c[key] ? this._hass.states[c[key]] : null;
    const raw = c[key] ? state?.state : weather?.attributes?.[key];
    const value = raw === undefined || raw === null || String(raw).trim() === "" ? NaN : Number(raw);
    const unit = c[key] ? state?.attributes?.unit_of_measurement : weather?.attributes?.[`${key}_unit`];
    return { value: Number.isFinite(value) ? value : null, unit: unit ?? "", entity: c[key] || c.weather || "" };
  }

  _format(value, digits) { return formatNumber(this._hass, value, digits); }
  _degrees(value, digits = 0) { return value === null || value === undefined ? "—" : `${this._format(value, digits)}°`; }
  _local(date, options) { return new Intl.DateTimeFormat("es-ES", { timeZone: this._hass.config?.time_zone, ...options }).format(date); }
  _hour(date) { return Number(this._local(date, { hour: "2-digit", hourCycle: "h23" })); }
  _dayKey(date) { return this._local(date, { year: "numeric", month: "2-digit", day: "2-digit" }); }

  /* ---- pintado ---- */

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    this._subscribe();
    this._renderNow($);
    this._renderWind($);
    this._renderFacts($);
    const hours = this._upcoming();
    this._renderNotice($, hours);
    this._renderHours($, hours);
    this._renderDays($);
    this._loadTrend();
  }

  _renderNow($) {
    const c = this._config;
    const temp = this._get("temperature");
    const known = (id) => { const s = this._hass.states[id]?.state; return s && s !== "unavailable" && s !== "unknown" ? s : null; };
    const condition = known(c.weather) ?? known(c.forecast);
    $(".name").textContent = c.name;
    $(".now").dataset.entity = temp.entity;
    $(".temp b").textContent = this._degrees(temp.value, 1);
    $(".temp b").style.color = temp.value === null ? "" : heat(temp.value);
    $(".icon").hidden = !condition;
    if (condition !== this._condition) {
      this._condition = condition;
      $(".icon").innerHTML = condition ? skyIcon(condition) : "";
    }
    $(".cond").textContent = condition ? CONDITIONS[condition]?.[0] ?? condition : temp.value === null ? "Sin datos" : "";
    const today = (this._forecasts.daily ?? []).find((d) => this._dayKey(new Date(d.datetime)) === this._dayKey(new Date()));
    const lo = this._get("temperature_min").value ?? today?.templow ?? null;
    const hi = this._get("temperature_max").value ?? today?.temperature ?? null;
    $(".range").textContent = lo === null && hi === null ? "" : `Mín ${this._degrees(lo, 1)} · Máx ${this._degrees(hi, 1)}`;
  }

  _renderWind($) {
    const wind = this._get("wind_speed");
    const bearing = this._get("wind_bearing").value;
    $(".compass").hidden = !wind.entity || (!this._config.wind_speed && wind.value === null);
    $(".compass").dataset.entity = wind.entity;
    const kmh = wind.value === null ? 0 : wind.value * ({ "m/s": 3.6, mph: 1.609, kn: 1.852 }[wind.unit] ?? 1);
    const calm = wind.value !== null && kmh < 1;
    const blowing = kmh >= 1 && bearing !== null;
    $(".speed b").textContent = wind.value === null ? "—" : calm ? "Calma" : this._format(wind.value, wind.value < 10 ? 1 : 0);
    $(".unit").textContent = wind.value === null ? "sin datos" : calm ? "sin viento" : wind.unit;
    $(".from").textContent = blowing ? WINDS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8] : "";
    // La flecha entra por donde viene el viento.
    for (const el of this.shadowRoot.querySelectorAll(".vane")) {
      el.style.display = blowing ? "" : "none";
      el.style.transform = `rotate(${bearing ?? 0}deg)`;
    }
    $(".breeze").classList.toggle("mid", kmh >= 12 && kmh < 35);
    $(".breeze").classList.toggle("high", kmh >= 35);
  }

  _renderFacts($) {
    const show = (sel, key, digits, note) => {
      const { value, unit, entity } = this._get(key);
      $(sel).hidden = !this._config[key] && value === null;
      $(sel).dataset.entity = entity;
      const suffix = document.createElement("span");
      suffix.textContent = ` ${unit || (key === "humidity" ? "%" : "")}`;
      $(`${sel} b`).replaceChildren(...(value === null ? ["—"] : [this._format(value, digits), suffix]));
      if (note) $(`${sel} .note`).textContent = value === null ? "" : note(value);
    };
    show(".gust", "wind_gust", 0);
    show(".hum", "humidity", 0, (v) => (v < 40 ? "baja" : v < 70 ? "normal" : v < 90 ? "alta" : "muy alta"));
    show(".pres", "pressure", 0, () => (this._trend === null ? "" : this._trend <= -1 ? "bajando" : this._trend >= 1 ? "subiendo" : "estable"));
    show(".rain", "rain", 1);
    $(".facts").hidden = [".gust", ".hum", ".pres", ".rain"].every((sel) => $(sel).hidden);
  }

  _upcoming() {
    const now = Date.now();
    return (this._forecasts.hourly ?? [])
      .map((h) => ({ ...h, at: new Date(h.datetime) }))
      .filter((h) => Number.isFinite(h.temperature) && h.at.getTime() > now - HOUR_MS && h.at.getTime() <= now + 24 * HOUR_MS);
  }

  _renderNotice($, hours) {
    const c = this._config;
    const texts = [];
    const own = WEATHER_SENSORS.map((key) => this._hass.states[c[key]]).filter(Boolean);
    const newest = Math.max(...own.map((s) => new Date(s.last_updated).getTime()));
    const age = own.length ? Math.floor((Date.now() - newest) / HOUR_MS) : 0;
    if (age >= c.stale_hours) texts.push(`La estación lleva ${age < 48 ? `${age} h` : `${Math.floor(age / 24)} días`} sin cambios`);
    const when = (h) => `${this._dayKey(h.at) === this._dayKey(new Date()) ? "hoy" : "mañana"} a las ${this._hour(h.at)} h`;
    const factor = { "m/s": 3.6, mph: 1.609, kn: 1.852 }[this._hass.states[c.forecast || c.weather]?.attributes?.wind_speed_unit] ?? 1;
    const celsius = this._hass.states[c.forecast || c.weather]?.attributes?.temperature_unit !== "°F";
    const frost = celsius && hours.find((h) => h.temperature <= 0);
    if (frost) texts.push(`Posible helada ${when(frost)}`);
    const gale = hours.find((h) => (h.wind_gust_speed ?? h.wind_speed ?? 0) * factor >= 50);
    if (gale) texts.push(`Viento fuerte ${when(gale)}`);
    $(".notice").hidden = !texts.length;
    $(".notice").textContent = texts.join(" · ");
  }

  _renderHours($, hours) {
    $(".hourly").hidden = hours.length < 3;
    if (hours.length < 3) return;
    $(".hourly .label").textContent = `Próximas ${hours.length - 1} horas`;
    const temps = hours.map((h) => h.temperature);
    const [lo, hi] = [Math.min(...temps), Math.max(...temps)];
    // Con días muy planos se deja un margen para no exagerar un grado de diferencia.
    const pad = Math.max(0, 6 - (hi - lo)) / 2;
    const y = (t) => 8 + (1 - (t - lo + pad) / (hi - lo + 2 * pad)) * 66;
    const x = (i) => (i / (hours.length - 1)) * 240;
    const line = hours.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(h.temperature).toFixed(1)}`).join("");
    $(".curve").setAttribute("d", line);
    $(".fill").setAttribute("d", `${line}L240 100L0 100Z`);
    const span = hi - lo + 2 * pad;
    $("#tiempo-heat").innerHTML = [0, 0.25, 0.5, 0.75, 1]
      .map((k) => `<stop offset="${k}" stop-color="${heat(hi + pad - ((k * 100 - 8) / 66) * span)}"/>`).join("");

    const mm = hours.map((h) => Math.max(0, Number(h.precipitation) || 0));
    const top = Math.max(3, ...mm);
    const width = 240 / hours.length;
    $(".bars").innerHTML = mm.map((v, i) => (v >= 0.1
      ? `<rect x="${(i * width + 1).toFixed(1)}" y="${(100 - (v / top) * 45).toFixed(1)}" width="${(width - 2).toFixed(1)}" height="${((v / top) * 45).toFixed(1)}" rx="1"/>` : "")).join("");
    const total = mm.reduce((a, b) => a + b, 0);
    const first = mm.findIndex((v) => v >= 0.1);
    $(".rainy").classList.toggle("wet", first >= 0);
    $(".rainy").textContent = first < 0 ? "Sin lluvia" : `${first === 0 ? "Lluvia ahora" : `Lluvia a las ${this._hour(hours[first].at)} h`} · ${this._format(total, 1)} mm`;

    const peaks = [temps.indexOf(hi), temps.indexOf(lo)].filter((v, i, all) => all.indexOf(v) === i);
    $(".peaks").innerHTML = peaks.map((i) => {
      const left = (i / (hours.length - 1)) * 100;
      const pos = `left:${left}%;top:${y(temps[i])}%`;
      return `<i style="${pos}"></i><span style="left:${clamp(left, 5, 95)}%;top:${y(temps[i])}%">${this._degrees(temps[i])}</span>`;
    }).join("");
    const last = hours.length - 1;
    const marks = [0, 0.25, 0.5, 0.75, 1].map((k) => Math.round(k * last));
    $(".ticks").innerHTML = marks.map((i) => `<span style="left:${(i / last) * 100}%">${i ? `${this._hour(hours[i].at)} h` : "Ahora"}</span>`).join("");
  }

  _renderDays($) {
    const today = this._dayKey(new Date());
    const start = Date.now() - 24 * HOUR_MS;
    const days = (this._forecasts.daily ?? [])
      .map((d) => ({ ...d, at: new Date(d.datetime) }))
      .filter((d) => Number.isFinite(d.temperature) && (d.at.getTime() > start && (this._dayKey(d.at) === today || d.at.getTime() > Date.now())))
      .slice(0, this._config.days);
    $(".days").hidden = !days.length;
    if (!days.length) return;
    const lows = days.map((d) => (Number.isFinite(d.templow) ? d.templow : d.temperature));
    const lo = Math.min(...lows);
    const hi = Math.max(...days.map((d) => d.temperature));
    const pos = (t) => (hi === lo ? 0 : ((t - lo) / (hi - lo)) * 100);
    $(".days").innerHTML = days.map((d, i) => {
      const name = this._dayKey(d.at) === today ? "Hoy" : this._local(d.at, { weekday: "short" });
      const rain = Number(d.precipitation) >= 0.1 ? `${this._format(Number(d.precipitation), 1)} mm` : "";
      const left = Math.min(pos(lows[i]), 94);
      const width = Math.max(6, pos(d.temperature) - left);
      return `<div class="day"><span class="when">${name}</span>${skyIcon(d.condition === "clear-night" ? "sunny" : d.condition)}<span class="mm">${rain}</span>
        <span class="lo">${this._degrees(lows[i])}</span>
        <span class="bar"><i style="left:${left}%;width:${width}%;background:linear-gradient(90deg,${heat(lows[i])},${heat(d.temperature)})"></i></span>
        <span class="hi">${this._degrees(d.temperature)}</span></div>`;
    }).join("");
  }
}

if (!customElements.get("tiempo-card")) {
  customElements.define("tiempo-card", TiempoCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "tiempo-card",
    name: "El tiempo",
    description: "Tiempo actual, viento, próximas 24 horas y previsión por días.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`tiempo-card ${VERSION}`);
}

/* -------------------------------------------------------------- camaras-card */

const DAY_MS = 24 * HOUR_MS;
// Detecciones, de más a menos importante: [clave, ahora mismo, en la leyenda, color].
const DETECTIONS = [
  ["visitor", "Llaman al timbre", "Timbre", "alert"], ["person", "Persona", "Personas", "alert"],
  ["package", "Paquete", "Paquetes", "other"], ["vehicle", "Vehículo", "Vehículos", "other"],
  ["animal", "Animal", "Animales", "other"], ["motion", "Movimiento", "Movimiento", "motion"],
];
const LIVE_FEATURE = 2; // CameraEntityFeature.STREAM

const CAMERAS_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --blue: #38bdf8; --alert: #fbbf24; --good: #6ee7b7; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  svg { display: block; }
  .root { position: relative; overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 16px;
    border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent); background: var(--bg);
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }

  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .name { flex: none; max-width: 60%; font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status { min-width: 0; padding: 5px 11px; border-radius: 99px; font-size: 13px; font-weight: 600; background: var(--panel); color: var(--muted);
    box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status.alert { color: var(--alert); background: color-mix(in srgb, var(--alert) 15%, transparent); }

  .stage { position: relative; color: #f1f5f9; overflow: hidden; border-radius: 14px; background: #0b1320; aspect-ratio: 16 / 9; }
  .stage > img, .stage .live, .stage .open { position: absolute; inset: 0; width: 100%; height: 100%; }
  .stage > img { object-fit: cover; }
  .stage .live { --ha-card-background: transparent; --card-background-color: transparent; --ha-card-border-width: 0; --ha-card-border-radius: 0; --ha-card-box-shadow: none; pointer-events: none; }
  .stage .live > * { display: block; width: 100%; height: 100%; }
  .stage::after { content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit;
    background: linear-gradient(#0b132080, transparent 26%, transparent 62%, #0b1320cc); transition: box-shadow .3s; }
  .stage.alert::after { box-shadow: inset 0 0 0 2px var(--alert); }
  .stage .open:focus-visible { outline-offset: -4px; }
  .message { position: absolute; inset: 0; display: grid; place-content: center; padding: 20px; text-align: center; color: var(--muted); }
  .badge { position: absolute; z-index: 1; top: 10px; left: 12px; display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; pointer-events: none; }
  .badge i { width: 8px; height: 8px; border-radius: 50%; background: var(--good); animation: pulse 2s ease-in-out infinite; }
  .badge.still i { background: #94a3b8; animation: none; }
  @keyframes pulse { 50% { opacity: .3; } }
  .caption { position: absolute; z-index: 1; left: 13px; right: 64px; bottom: 10px; pointer-events: none; }
  .caption b { display: block; font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .caption span { font-size: 13px; color: #dbe4ef; }
  .stage.alert .caption span { color: var(--alert); font-weight: 600; }
  .lamp { position: absolute; z-index: 1; right: 10px; bottom: 10px; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: #0b1320b3; }
  .lamp svg { width: 21px; height: 21px; }
  .lamp.on { background: var(--alert); color: #1b2a3f; }
  .lamp:disabled { opacity: .45; cursor: not-allowed; }

  .thumbs { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; }
  .thumbs.few { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
  .thumb { position: relative; color: #f1f5f9; overflow: hidden; border-radius: 12px; aspect-ratio: 16 / 10; background: #0b1320; }
  .thumb img { width: 100%; height: 100%; object-fit: cover; opacity: .75; transition: opacity .3s; }
  .thumb.on img { opacity: 1; }
  .thumb::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(transparent 45%, #0b1320d9); }
  .thumb.on::after { box-shadow: inset 0 0 0 2px var(--blue); }
  .thumb.alert::after { box-shadow: inset 0 0 0 2px var(--alert); }
  .thumb.off img { visibility: hidden; }
  .thumb span { position: absolute; z-index: 1; left: 8px; right: 8px; bottom: 6px; font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .thumb small { position: absolute; z-index: 1; inset: 0 6px 16px; display: grid; place-content: center; font-size: 11px; color: var(--muted); text-align: center; }

  .panel { padding: 12px 13px; border-radius: 14px; background: var(--panel); min-width: 0; }
  .line { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .label { flex: none; font-size: 13px; color: var(--muted); }
  .last { font-size: 13px; font-weight: 600; text-align: right; }
  .rows { display: grid; gap: 8px; margin-top: 11px; }
  .row { display: grid; grid-template-columns: 64px minmax(0, 1fr); align-items: center; gap: 10px; width: 100%; }
  .row span { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .track { position: relative; height: 20px; border-radius: 6px; overflow: hidden; background: color-mix(in srgb, var(--ink) 5%, transparent); }
  .track i { position: absolute; border-radius: 2px; min-width: 3px; transform: translateX(-1px); }
  .track .motion { top: 7px; bottom: 7px; background: #94a3b8; }
  .track .other { top: 4px; bottom: 4px; background: var(--blue); }
  .track .alert { top: 2px; bottom: 2px; background: var(--alert); }
  .ticks { display: flex; justify-content: space-between; margin: 5px 0 0 74px; font-size: 12px; color: var(--muted); }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 9px; font-size: 13px; color: var(--muted); }
  .legend span { display: flex; align-items: center; gap: 6px; }
  .legend i { width: 8px; height: 8px; border-radius: 3px; }
  .legend .motion { background: #94a3b8; } .legend .other { background: var(--blue); } .legend .alert { background: var(--alert); }
  .legend b { color: var(--text); font-weight: 600; }
  [hidden] { display: none !important; }

${PLAIN_STYLE}
  @container (max-width: 335px) { .root { padding: 14px; } .line { display: block; } .last { text-align: left; } }
  @media (prefers-reduced-motion: reduce) { .badge i { animation: none; } }
`;

const CAMERAS_TEMPLATE = `
  <style>${CAMERAS_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head"><div class="name"></div><div class="status"></div></div>
      <div class="stage">
        <img alt="" hidden>
        <div class="live"></div>
        <div class="message" hidden></div>
        <button class="open" data-act="open"></button>
        <div class="badge"><i></i><span></span></div>
        <div class="caption"><b></b><span></span></div>
        <button class="lamp" data-act="lamp" hidden>${icon("light")}</button>
      </div>
      <div class="thumbs"></div>
      <div class="panel" hidden>
        <div class="line"><span class="label">Últimas 24 horas</span><span class="last"></span></div>
        <div class="rows"></div>
        <div class="ticks"></div>
        <div class="legend"></div>
      </div>
    </div>
  </ha-card>
`;

class CamarasCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = CAMERAS_TEMPLATE;
    this._visible = false;
    this._shots = new Map();
    this._askedAt = new Map();
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
  }

  setConfig(config) {
    if (!Array.isArray(config?.cameras) || !config.cameras.length) throw new Error("Indica al menos una cámara en cameras");
    const cameras = config.cameras.map((c) => (typeof c === "string" ? { entity: c } : c));
    if (cameras.some((c) => !c?.entity?.startsWith?.("camera."))) throw new Error("Cada elemento de cameras necesita una entidad camera");
    if (cameras.some((c) => c.snapshot_action && !/^\w+\.\w+$/.test(c.snapshot_action))) throw new Error("snapshot_action tiene que ser una acción, como integracion.hacer_foto");
    const merged = { name: "Cámaras", live: true, follow: true, refresh: 10, ...config, cameras };
    merged.refresh = Number(merged.refresh);
    if (!(merged.refresh >= 2)) throw new Error("refresh tiene que ser un número de segundos, 2 como mínimo");
    this._config = merged;
    applyTheme(this, this._config);
    this._selected = Math.min(this._selected ?? 0, cameras.length - 1);
    this._events = null;
    this._historyAt = 0;
    this._active = null;
    this._shots.clear();
    this._stopLive();
    this._build();
    this._schedule();
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._live) this._live.hass = hass;
    this._render();
  }

  connectedCallback() {
    // Fuera de la pantalla no se pide vídeo ni imágenes.
    this._observer = new IntersectionObserver((entries) => {
      this._visible = entries.at(-1).isIntersecting;
      this._render();
      this._refresh();
    }, { rootMargin: "150px" });
    this._observer.observe(this);
    // Las fotos nuevas solo se piden cuando la tarjeta se ve de verdad, no cuando está cerca.
    this._openObserver = new IntersectionObserver((entries) => {
      if (entries.at(-1).intersectionRatio >= 0.2 && this.checkVisibility?.({ visibilityProperty: true }) !== false) this._askSnapshots();
    }, { threshold: [0, 0.2, 0.5, 0.9] });
    this._openObserver.observe(this);
    this._schedule();
  }

  disconnectedCallback() {
    this._observer?.disconnect();
    this._openObserver?.disconnect();
    this._visible = false;
    clearInterval(this._timer);
    clearInterval(this._clock);
    this._stopLive();
  }

  getCardSize() { return 9; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("camera.") && hass.states[id].state !== "unavailable");
    return { cameras: ids.slice(0, 3).map((entity) => ({ entity })) };
  }

  static getConfigForm() {
    const labels = {
      theme_colors: "Colores del panel", name: "Nombre", cameras: "Cámaras", live: "Vídeo en directo en la imagen grande",
      follow: "Cambiar sola a la cámara que detecta a alguien", refresh: "Segundos entre imágenes",
    };
    const entity = (label, domain) => ({ label, selector: { entity: { filter: { domain } } } });
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "cameras", required: true, selector: { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
          entity: { ...entity("Cámara", "camera"), required: true }, name: { label: "Nombre", selector: { text: {} } }, light: entity("Luz", ["light", "switch"]),
          visitor: entity("Timbre", "binary_sensor"), person: entity("Persona", "binary_sensor"), package: entity("Paquete", "binary_sensor"),
          vehicle: entity("Vehículo", "binary_sensor"), animal: entity("Animal", "binary_sensor"), motion: entity("Movimiento", "binary_sensor"),
          aspect_ratio: { label: "Proporción de la imagen (16:9, 4:3…)", selector: { text: {} } },
          snapshot_action: { label: "Acción para pedir una foto nueva al abrir", selector: { text: {} } },
        } } } },
        { name: "live", selector: { boolean: {} } }, { name: "follow", selector: { boolean: {} } },
        { name: "refresh", selector: { number: { min: 2, max: 300, step: 1, mode: "box" } } },
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- lectura ---- */

  _state(id) { return id ? this._hass.states[id] : undefined; }
  _works(camera) { const s = this._state(camera.entity)?.state; return Boolean(s) && s !== "unavailable"; }
  _title(camera) { return camera.name || this._state(camera.entity)?.attributes?.friendly_name || camera.entity; }
  _detected(camera) { return DETECTIONS.filter(([key]) => this._state(camera[key])?.state === "on"); }
  _hasSensors(camera) { return DETECTIONS.some(([key]) => camera[key]); }

  _ago(ms) {
    const minutes = Math.floor((Date.now() - ms) / 60000);
    if (minutes < 1) return "hace un momento";
    if (minutes < 60) return `hace ${minutes} min`;
    return `hace ${Math.floor(minutes / 60)} h`;
  }

  _lastOf(camera) {
    const events = (this._events ?? []).filter((e) => e.camera === camera && e.kind !== "motion");
    return events.reduce((best, e) => (!best || e.end > best.end ? e : best), null);
  }

  /* ---- acciones ---- */

  _click(ev) {
    const button = ev.target.closest?.("button");
    if (!button || !this._hass) return;
    const camera = this._config.cameras[this._selected];
    if (button.dataset.index !== undefined) {
      this._pickedAt = Date.now();
      this._select(Number(button.dataset.index));
    } else if (button.dataset.act === "open") {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: camera.entity } }));
    } else if (button.dataset.act === "lamp") {
      this._hass.callService("homeassistant", "toggle", { entity_id: camera.light });
    }
  }

  _select(index) {
    if (index === this._selected) return;
    this._selected = index;
    this._stopLive();
    this._render();
  }

  // Si alguien llama o aparece, pasa a esa cámara, salvo que se haya elegido otra hace poco.
  _follow() {
    const active = new Set();
    for (const camera of this._config.cameras) {
      for (const [key] of this._detected(camera)) active.add(camera[key]);
    }
    const before = this._active;
    this._active = active;
    if (before && (active.size !== before.size || [...active].some((id) => !before.has(id)))) this._historyAt = Math.min(this._historyAt, Date.now() - 4.75 * 60000);
    if (!this._config.follow || Date.now() - (this._pickedAt ?? 0) < 60000) return;
    for (const key of ["visitor", "person"]) {
      const index = this._config.cameras.findIndex((c) => active.has(c[key]) && !before?.has(c[key]) && this._works(c));
      if (index >= 0) return this._select(index);
    }
  }

  /* ---- imágenes ---- */

  _schedule() {
    clearInterval(this._timer);
    clearInterval(this._clock);
    if (!this._config || !this.isConnected) return;
    this._timer = setInterval(() => this._refresh(), this._config.refresh * 1000);
    this._clock = setInterval(() => this._render(), 30000);
  }

  // Hay cámaras que solo guardan su última captura: se les pide una nueva, sin repetir en dos minutos.
  _askSnapshots() {
    if (!this._hass || !this._config) return;
    this._config.cameras.forEach((camera, index) => {
      if (!camera.snapshot_action || !this._works(camera) || (index === this._selected && this._live)) return;
      if (Date.now() - (this._askedAt.get(camera.entity) ?? 0) < 120000) return;
      this._askedAt.set(camera.entity, Date.now());
      const [domain, service] = camera.snapshot_action.split(".");
      Promise.resolve(this._hass.callService(domain, service, { entity_id: camera.entity }, undefined, false)).catch(() => {}); // Queda la foto anterior.
    });
  }

  _refresh() {
    if (!this._visible || document.hidden || !this._hass) return;
    for (const camera of this._config.cameras) {
      const picture = this._state(camera.entity)?.attributes?.entity_picture;
      const shot = this._shots.get(camera) ?? {};
      if (!picture || !this._works(camera) || shot.loading) continue;
      const url = `${picture}${picture.includes("?") ? "&" : "?"}width=640&height=480&_=${Date.now()}`;
      const image = new Image();
      shot.loading = true;
      shot.asked = true;
      this._shots.set(camera, shot);
      const done = (ok) => {
        shot.loading = false;
        shot.failed = !ok;
        if (ok) shot.src = image.src;
        this._render();
      };
      image.onload = () => done(true);
      image.onerror = () => done(false);
      image.src = this._hass.hassUrl ? this._hass.hassUrl(url) : url;
    }
  }

  // El vídeo lo pone la propia tarjeta de imagen de Home Assistant.
  async _startLive(camera) {
    if (this._liveFor === camera || !window.loadCardHelpers) return;
    this._stopLive();
    this._liveFor = camera;
    try {
      const helpers = await window.loadCardHelpers();
      if (this._liveFor !== camera) return;
      const none = { action: "none" };
      const card = helpers.createCardElement({
        type: "picture-entity", entity: camera.entity, camera_view: "live", show_name: false, show_state: false,
        fit_mode: "cover", aspect_ratio: this._ratio(camera), tap_action: none, hold_action: none, double_tap_action: none,
      });
      card.hass = this._hass;
      card.inert = true;
      this._live = card;
      this.shadowRoot.querySelector(".live").replaceChildren(card);
    } catch {
      this._live = null; // Queda la imagen fija.
    }
    this._render();
  }

  _stopLive() {
    this._live = null;
    this._liveFor = null;
    this.shadowRoot.querySelector(".live").replaceChildren();
  }

  _ratio(camera) {
    const match = /^\s*(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)\s*$/.exec(camera.aspect_ratio ?? "");
    return match && Number(match[1]) && Number(match[2]) ? `${match[1]}:${match[2]}` : "16:9";
  }

  /* ---- historial ---- */

  async _loadHistory() {
    const now = Date.now();
    const cameras = this._config.cameras;
    const ids = [...new Set(cameras.flatMap((c) => DETECTIONS.map(([key]) => c[key]).filter(Boolean)))];
    if (!ids.length || !this._visible || !this._hass.callWS || now - this._historyAt < 5 * 60000) return;
    this._historyAt = now;
    try {
      const data = await this._hass.callWS({
        type: "history/history_during_period", start_time: new Date(now - DAY_MS).toISOString(), end_time: new Date(now).toISOString(),
        entity_ids: ids, minimal_response: true, no_attributes: true,
      });
      if (this._config.cameras !== cameras) return;
      this._events = cameras.flatMap((camera) => DETECTIONS.flatMap(([kind]) => this._spans(data?.[camera[kind]] ?? [], now).map((span) => ({ ...span, camera, kind }))));
    } catch {
      this._events = null;
    }
    this._render();
  }

  // Tramos con la detección activa; los separados por menos de un minuto cuentan como uno.
  _spans(states, now) {
    const spans = [];
    states.forEach((state, i) => {
      if (state.s !== "on") return;
      const start = Math.max(state.lu * 1000, now - DAY_MS);
      const end = i + 1 < states.length ? states[i + 1].lu * 1000 : now;
      const last = spans.at(-1);
      if (last && start - last.end < 60000) last.end = end;
      else spans.push({ start, end });
    });
    return spans;
  }

  /* ---- pintado ---- */

  _build() {
    const make = (className) => (_, index) => {
      const button = document.createElement("button");
      button.className = className;
      button.dataset.index = index;
      button.innerHTML = className === "thumb" ? '<img alt="" hidden><small></small><span></span>' : '<span></span><div class="track"></div>';
      return button;
    };
    const { cameras } = this._config;
    const thumbs = this.shadowRoot.querySelector(".thumbs");
    thumbs.replaceChildren(...cameras.map(make("thumb")));
    thumbs.classList.toggle("few", cameras.length <= 3);
    thumbs.hidden = cameras.length < 2;
    this.shadowRoot.querySelector(".rows").replaceChildren(...cameras.map(make("row")));
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    this._follow();
    this._renderHead($);
    this._renderStage($);
    this._renderThumbs();
    this._renderHistory($);
    this._loadHistory();
    if (this._config.cameras.some((c) => !this._shots.get(c)?.asked)) this._refresh();
  }

  _renderHead($) {
    const { cameras } = this._config;
    const important = new Set(["visitor", "person"]);
    const seen = cameras.map((c) => [c, this._detected(c).find(([key]) => important.has(key))]).filter(([, d]) => d);
    seen.sort((a, b) => DETECTIONS.indexOf(a[1]) - DETECTIONS.indexOf(b[1]));
    const down = cameras.filter((c) => !this._works(c)).length;
    $(".name").textContent = this._config.name;
    $(".status").classList.toggle("alert", seen.length > 0);
    $(".status").textContent = seen.length ? `${seen[0][1][1]} · ${this._title(seen[0][0])}`
      : down ? `${down} sin conexión` : cameras.some((c) => this._hasSensors(c)) ? "Todo tranquilo" : "";
    $(".status").hidden = !$(".status").textContent;
  }

  _renderStage($) {
    const camera = this._config.cameras[this._selected];
    const works = this._works(camera);
    const canLive = this._config.live && works && this._visible && Boolean(this._state(camera.entity).attributes?.supported_features & LIVE_FEATURE);
    if (canLive) this._startLive(camera);
    else if (this._liveFor) this._stopLive();

    const shot = this._shots.get(camera);
    const src = works ? shot?.src : null;
    const image = $(".stage > img");
    image.hidden = !src;
    if (src && image.getAttribute("src") !== src) image.src = src;
    $(".message").hidden = Boolean(this._live) || Boolean(src);
    $(".message").textContent = works ? (shot?.failed ? "La cámara no envía imagen" : "Cargando imagen…") : "Sin conexión con la cámara";
    $(".stage").style.aspectRatio = this._ratio(camera).replace(":", " / ");
    $(".badge").hidden = !works;
    $(".badge").classList.toggle("still", !this._live);
    $(".badge span").textContent = this._live ? "En directo" : `Imagen cada ${this._config.refresh} s`;
    $(".caption b").textContent = this._title(camera);
    $(".open").setAttribute("aria-label", `Ampliar ${this._title(camera)}`);

    const detected = this._detected(camera);
    const last = this._lastOf(camera);
    $(".stage").classList.toggle("alert", detected[0]?.[3] === "alert");
    $(".caption span").textContent = detected.length ? `${detected[0][1]} ahora`
      : last ? `${DETECTIONS.find(([key]) => key === last.kind)[1].replace("Llaman al timbre", "Timbre")} ${this._ago(last.end)}`
        : this._events && this._hasSensors(camera) ? "Nadie en las últimas 24 h" : "";

    const lamp = this._state(camera.light);
    $(".lamp").hidden = !camera.light;
    $(".lamp").disabled = !lamp || lamp.state === "unavailable";
    $(".lamp").classList.toggle("on", lamp?.state === "on");
    $(".lamp").setAttribute("aria-label", lamp?.state === "on" ? "Apagar la luz" : "Encender la luz");
  }

  _renderThumbs() {
    this.shadowRoot.querySelectorAll(".thumb").forEach((thumb, index) => {
      const camera = this._config.cameras[index];
      const works = this._works(camera);
      const shot = this._shots.get(camera);
      const image = thumb.querySelector("img");
      thumb.classList.toggle("on", index === this._selected);
      thumb.classList.toggle("off", !works);
      thumb.classList.toggle("alert", this._detected(camera)[0]?.[3] === "alert");
      thumb.setAttribute("aria-pressed", String(index === this._selected));
      image.hidden = !shot?.src;
      if (shot?.src && image.getAttribute("src") !== shot.src) image.src = shot.src;
      thumb.querySelector("small").textContent = !works ? "Sin conexión" : shot?.failed && !shot.src ? "Sin imagen" : "";
      thumb.querySelector("span").textContent = this._title(camera);
    });
  }

  _renderHistory($) {
    const events = this._events;
    $(".panel").hidden = !events;
    if (!events) return;
    const now = Date.now();
    const start = now - DAY_MS;
    this.shadowRoot.querySelectorAll(".row").forEach((row, index) => {
      const camera = this._config.cameras[index];
      row.hidden = !this._hasSensors(camera);
      row.querySelector("span").textContent = this._title(camera);
      // Lo importante se pinta al final, por encima del movimiento.
      row.querySelector(".track").innerHTML = events.filter((e) => e.camera === camera && e.end > start).reverse().map((e) => {
        const from = Math.max(e.start, start);
        return `<i class="${DETECTIONS.find(([key]) => key === e.kind)[3]}" style="left:${(((from - start) / DAY_MS) * 100).toFixed(2)}%;width:${(((e.end - from) / DAY_MS) * 100).toFixed(2)}%"></i>`;
      }).join("");
    });
    const hour = new Intl.DateTimeFormat("es-ES", { hour: "numeric", hourCycle: "h23", timeZone: this._hass.config?.time_zone });
    $(".ticks").innerHTML = [24, 16, 8, 0].map((h) => `<span>${h ? `${Number.parseInt(hour.format(now - h * HOUR_MS), 10)} h` : "Ahora"}</span>`).join("");
    $(".legend").innerHTML = DETECTIONS.map(([key, , label, color]) => {
      const count = events.filter((e) => e.kind === key).length;
      return count ? `<span><i class="${color}"></i>${label} <b>${count}</b></span>` : "";
    }).join("");
    $(".legend").hidden = !events.length;
    $(".last").textContent = events.length ? "" : "Sin detecciones";
  }
}

if (!customElements.get("camaras-card")) {
  customElements.define("camaras-card", CamarasCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "camaras-card",
    name: "Cámaras",
    description: "Una cámara en grande, las demás en pequeño y las detecciones de las últimas 24 horas.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`camaras-card ${VERSION}`);
}

/* ---------------------------------------------------------------- clima-card */

// Modos en el orden en que se muestran: [texto, icono, tono].
const CLIMATE_MODES = {
  off: ["Apagado", "off", ""], heat: ["Calor", "flame", "hot"], cool: ["Frío", "snow", "cold"], heat_cool: ["Auto", "auto", "air"],
  auto: ["Auto", "auto", "air"], dry: ["Secar", "drop", "air"], fan_only: ["Aire", "fan", "air"],
};
const CLIMATE_ACTIONS = {
  heating: ["Calentando", "hot"], preheating: ["Precalentando", "hot"], defrosting: ["Desescarchando", "air"], cooling: ["Enfriando", "cold"],
  drying: ["Secando", "air"], fan: ["Ventilando", "air"], idle: ["En espera", ""], off: ["Apagado", ""],
};
const CLIMATE_PRESETS = {
  none: "Normal", manual: "Manual", auto: "Programa", schedule: "Programa", temporary_manual: "Temporal", away: "Ausente", eco: "Eco",
  comfort: "Confort", boost: "Máximo", sleep: "Noche", home: "En casa", activity: "Actividad",
};
const CLIMATE_FANS = { auto: "Auto", low: "Baja", medium: "Media", high: "Alta", on: "Sí", off: "No", quiet: "Silencio" };
const CLIMATE_ICONS = {
  off: '<path d="M12 4v8M7.500 6.800a7 7 0 1 0 9 0"/>',
  flame: '<path d="M12 3c.5 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2 .9-3.500 2-4.700.4 1.200 1 1.900 1.900 2.300C10 8.500 10.300 5.500 12 3z"/>',
  snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.800 4.700 12 6.800l2.200-2.100M9.800 19.300l2.200-2.100 2.200 2.100"/>',
  auto: '<path d="M5 9a7.500 7.500 0 0 1 13.500-1.500M19 15a7.500 7.500 0 0 1-13.500 1.500M18.800 3.500v4.200h-4.200M5.200 20.500v-4.200h4.200"/>',
  drop: '<path d="M12 3.500c3 3.700 5.500 6.700 5.500 10a5.500 5.500 0 0 1-11 0c0-3.300 2.500-6.300 5.500-10z"/>',
  fan: '<path d="M3 9h11a2.500 2.500 0 1 0-2.400-3.200M3 13h15a2.500 2.500 0 1 1-2.400 3.200M3 17h8"/>',
};
// Algunos termostatos mandan los grados en otra escala, o llaman «auto» a una calefacción que solo calienta.
const climateView = (zone, state, attr = {}) => {
  const scale = (value, factor) => (typeof value === "number" && factor ? Number((value * factor).toFixed(2)) : value);
  const fixed = { ...attr, current_temperature: scale(attr.current_temperature, zone.current_factor) };
  for (const key of ["temperature", "min_temp", "max_temp", "target_temp_low", "target_temp_high"]) fixed[key] = scale(attr[key], zone.target_factor);
  if (zone.step) fixed.target_temp_step = zone.step;
  const plain = (mode) => (zone.heating && mode === "heat_cool" ? "heat" : mode);
  if (attr.hvac_modes) fixed.hvac_modes = [...new Set(attr.hvac_modes.map(plain))];
  return { state: plain(state), attr: fixed };
};
const SEND_MS = 900;
const HOLD_MS = 15000;

const CLIMATE_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --hot: #fb923c; --cold: #38bdf8; --air: #cbd5e1; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--cold); outline-offset: 2px; }
  button:disabled { cursor: not-allowed; opacity: .4; }
  svg { display: block; }
  .root { position: relative; overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 16px;
    border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent); background: var(--bg); --tone: #64748b;
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }
  .hot { --tone: var(--hot); } .cold { --tone: var(--cold); } .air { --tone: var(--air); }

  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .name { min-width: 0; font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .outdoor { flex: none; padding: 5px 11px; border-radius: 99px; font-size: 13px; color: var(--muted); background: var(--panel); }
  .outdoor b { color: var(--text); }

  .zones { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; }
  .zones:where(:has(> :nth-child(4):last-child)) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .zone { min-width: 0; padding: 9px 12px; border-radius: 14px; background: var(--panel); display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 8px; align-items: center; --tone: #64748b; }
  .zone.hot { --tone: var(--hot); } .zone.cold { --tone: var(--cold); } .zone.air { --tone: var(--air); }
  .zone.on { box-shadow: inset 0 0 0 2px var(--text); }
  .zone span { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .zone b { grid-row: span 2; font-size: 18px; font-variant-numeric: tabular-nums; }
  .zone small { font-size: 12px; color: var(--muted); display: flex; align-items: center; gap: 6px; min-width: 0; white-space: nowrap; }
  .zone small::before { content: ""; flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--tone); }

  .control { display: flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: -26px; }
  .step { flex: none; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: color-mix(in srgb, var(--ink) 9%, transparent); transition: background .2s; }
  .step:not(:disabled):active { background: color-mix(in srgb, var(--ink) 20%, transparent); }
  .step svg { width: 22px; height: 22px; }
  .dial { position: relative; flex: 0 1 204px; min-width: 0; aspect-ratio: 1; border-radius: 50%; text-align: center; }
  .dial > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .dial path { fill: none; stroke-width: 11; stroke-linecap: round; }
  .dial .track { stroke: color-mix(in srgb, var(--ink) 9%, transparent); }
  .dial .span { stroke: var(--tone); opacity: .85; }
  .working .dial .span { animation: breathe 2.600s ease-in-out infinite; filter: drop-shadow(0 0 7px var(--tone)); }
  @keyframes breathe { 50% { opacity: .4; } }
  .dial .now { fill: var(--text); }
  .dial .goal { fill: var(--paper); stroke: var(--tone); stroke-width: 5; }
  .face { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; }
  .face small { font-size: 14px; font-weight: 600; color: var(--tone); }
  .face small.calm { color: var(--muted); }
  .face b { font-size: 46px; line-height: 1.100; font-weight: 700; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
  .face span { color: var(--muted); }
  .face span i { font-style: normal; font-weight: 700; font-size: 16px; color: var(--text); font-variant-numeric: tabular-nums; }
  .hint { margin-top: 2px; text-align: center; font-size: 13px; color: var(--muted); }
  .notice { padding: 9px 13px; border-radius: 12px; font-weight: 600; color: var(--hot); background: color-mix(in srgb, var(--hot) 14%, transparent); }

  .modes { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 7px; }
  .mode { display: grid; justify-items: center; gap: 3px; padding: 8px 2px; border-radius: 13px; background: var(--panel); font-size: 12px; font-weight: 600; color: var(--muted); }
  .modes.many { gap: 5px; }
  .many .mode { padding: 8px 0; font-size: 11px; }
  .mode svg { width: 21px; height: 21px; }
  .mode.on { color: var(--text); background: color-mix(in srgb, var(--ink) 14%, transparent); }
  .mode.on.hot, .mode.on.cold { color: var(--tone); background: color-mix(in srgb, var(--tone) 20%, transparent); }
  .option { display: grid; grid-template-columns: 82px minmax(0, 1fr); align-items: center; gap: 10px; font-size: 13px; color: var(--muted); }
  .choices { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 3px; padding: 3px; border-radius: 12px; background: var(--panel); }
  .choices button { padding: 6px 2px; border-radius: 9px; text-align: center; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
  .choices button.on { color: var(--text); background: color-mix(in srgb, var(--ink) 14%, transparent); }

  .panel { padding: 12px 13px; border-radius: 14px; background: var(--panel); min-width: 0; }
  .line { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .label { flex: none; font-size: 13px; color: var(--muted); }
  .ran { font-size: 13px; font-weight: 600; text-align: right; }
  .starts { font-size: 11px; text-align: right; color: var(--muted); }
  .chart { position: relative; height: 86px; margin-top: 24px; }
  .chart svg { width: 100%; height: 100%; overflow: visible; }
  .chart path { fill: none; vector-effect: non-scaling-stroke; }
  .chart .curve { stroke: var(--text); stroke-width: 2.500; stroke-linejoin: round; stroke-linecap: round; }
  .chart .target { stroke: var(--muted); stroke-width: 1.500; stroke-dasharray: 4 4; }
  .chart rect { fill: var(--tone); opacity: .28; }
  .peaks span { position: absolute; transform: translate(-50%, -100%); margin-top: -7px; font-size: 13px; font-weight: 700; white-space: nowrap; }
  .peaks .low { transform: translateX(-50%); margin-top: 6px; }
  .peaks i { position: absolute; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--text); box-shadow: 0 0 0 3px var(--paper); }
  .ticks { display: flex; justify-content: space-between; margin-top: 6px; font-size: 12px; color: var(--muted); }
  .key { margin-top: 5px; font-size: 12px; color: var(--muted); }
  [hidden] { display: none !important; }

${PLAIN_STYLE}
  @container (max-width: 335px) {
    .root { padding: 14px; }
    .control { gap: 8px; }
    .step { width: 42px; height: 42px; }
    .face b { font-size: 34px; }
    .face span { font-size: 12px; }
    .face span i { font-size: 14px; }
    .modes { grid-auto-flow: row; grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .zones, .option { grid-template-columns: minmax(0, 1fr); }
    .option { gap: 5px; }
  }
  @media (prefers-reduced-motion: reduce) { .dial .span { animation: none !important; } }
`;

const plainIcon = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const DIAL_START = 135;
const DIAL_SWEEP = 270;
const dialPoint = (share) => {
  const angle = ((DIAL_START + share * DIAL_SWEEP) * Math.PI) / 180;
  return [100 + 84 * Math.cos(angle), 100 + 84 * Math.sin(angle)].map((v) => v.toFixed(2));
};
const dialArc = (from, to) => {
  const [a, b] = from < to ? [from, to] : [to, from];
  return `M${dialPoint(a).join(" ")}A84 84 0 ${(b - a) * DIAL_SWEEP > 180 ? 1 : 0} 1 ${dialPoint(b).join(" ")}`;
};

// Cuántas veces arranca. Sin hvac_action se deduce: cada arranque sube la temperatura un grado o más.
const countStarts = (points, heating) => {
  if (points.some((p) => p.action)) return { count: points.filter((p, i) => i && p.tone && p.on && !points[i - 1].tone).length, guess: false };
  if (!heating) return null;
  let count = 0;
  let rising = false;
  let edge = null;
  for (const p of points) {
    if (!p.on || p.now === null) {
      if (!p.on) [rising, edge] = [false, null];
    } else if (edge === null) edge = p.now;
    else if (rising) {
      edge = Math.max(edge, p.now);
      if (edge - p.now >= 1) [rising, edge] = [false, p.now];
    } else {
      edge = Math.min(edge, p.now);
      if (p.now - edge >= 1) [rising, edge, count] = [true, p.now, count + 1];
    }
  }
  return { count, guess: true };
};

const CLIMATE_TEMPLATE = `
  <style>${CLIMATE_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head"><div class="name"></div><button class="outdoor" data-act="outdoor">Fuera <b></b></button></div>
      <div class="zones"></div>
      <div class="control">
        <button class="step" data-act="down" aria-label="Bajar la temperatura">${plainIcon('<path d="M6 12h12"/>')}</button>
        <button class="dial" data-act="info">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <path class="track" d="${dialArc(0, 1)}"/><path class="span"/><circle class="now" r="5.500"/><circle class="goal" r="9"/>
          </svg>
          <div class="face"><small></small><b></b><span>Objetivo <i></i></span></div>
        </button>
        <button class="step" data-act="up" aria-label="Subir la temperatura">${plainIcon('<path d="M12 6v12M6 12h12"/>')}</button>
      </div>
      <div class="hint"></div>
      <div class="notice" role="alert" hidden></div>
      <div class="modes"></div>
      <div class="option fan"><span>Ventilador</span><div class="choices"></div></div>
      <div class="option preset"><span>Uso</span><div class="choices"></div></div>
      <div class="panel" hidden>
        <div class="line"><span class="label">Últimas 24 horas</span><span class="ran"></span></div>
        <div class="starts" hidden></div>
        <div class="chart">
          <svg viewBox="0 0 240 100" preserveAspectRatio="none" aria-hidden="true"><g class="runs"></g><path class="target"/><path class="curve"/></svg>
          <div class="peaks"></div>
        </div>
        <div class="ticks"></div>
        <div class="key">Línea discontinua: temperatura objetivo</div>
      </div>
    </div>
  </ha-card>
`;

class ClimaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = CLIMATE_TEMPLATE;
    this._pending = new Map();
    this._history = new Map();
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
  }

  setConfig(config) {
    const list = config?.zones ?? (config?.entity ? [{ entity: config.entity }] : []);
    if (!Array.isArray(list) || !list.length) throw new Error("Indica al menos un termostato en zones");
    const zones = list.map((z) => (typeof z === "string" ? { entity: z } : z));
    if (zones.some((z) => !z?.entity?.startsWith?.("climate."))) throw new Error("Cada elemento de zones necesita una entidad climate");
    if (zones.some((z) => ["current_factor", "target_factor", "step"].some((key) => z[key] !== undefined && !(Number.isFinite(z[key]) && z[key] > 0)))) throw new Error("current_factor, target_factor y step deben ser números mayores que cero");
    this._config = { name: "Climatización", ...config, zones };
    applyTheme(this, this._config);
    this._selected = Math.min(this._selected ?? 0, zones.length - 1);
    this._history.clear();
    this.shadowRoot.querySelector(".zones").replaceChildren(...zones.map((_, index) => {
      const button = document.createElement("button");
      button.className = "zone";
      button.dataset.index = index;
      button.innerHTML = "<span></span><b></b><small></small>";
      return button;
    }));
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._render(), 60000);
    this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._noticeTimer);
    // Lo que se haya pulsado y aún no se haya enviado, se envía.
    for (const id of this._pending.keys()) this._send(id);
  }

  getCardSize() { return 10; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("climate.") && hass.states[id].state !== "unavailable");
    return { zones: ids.slice(0, 2).map((entity) => ({ entity })) };
  }

  static getConfigForm() {
    const labels = { theme_colors: "Colores del panel", name: "Nombre", zones: "Termostatos", outdoor: "Temperatura exterior" };
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "zones", required: true, selector: { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
          entity: { label: "Termostato", required: true, selector: { entity: { filter: { domain: "climate" } } } }, name: { label: "Nombre", selector: { text: {} } },
        } } } },
        { name: "outdoor", selector: { entity: { filter: { domain: "sensor", device_class: "temperature" } } } },
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- lectura ---- */

  _number(value) { return value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value); }
  _degrees(value, fixed = false) { return value === null ? "—" : `${formatNumber(this._hass, value, 1, fixed)}°`; }

  _tone(state, action) { return action ? CLIMATE_ACTIONS[action]?.[1] ?? "" : CLIMATE_MODES[state]?.[2] ?? ""; }

  _read(zone) {
    const stateObj = this._hass.states[zone.entity];
    const { state, attr } = climateView(zone, stateObj?.state, stateObj?.attributes);
    const works = Boolean(stateObj) && !["unavailable", "unknown"].includes(state);
    const mode = works ? state : null;
    const action = works && mode !== "off" ? attr.hvac_action : null;
    const pending = this._pending.get(zone.entity);
    const target = this._number(attr.temperature);
    if (pending?.sent && (target === pending.value || Date.now() > pending.until)) this._pending.delete(zone.entity);
    return {
      works, mode, action, attr, name: zone.name || attr.friendly_name || zone.entity,
      now: works ? this._number(attr.current_temperature) : null,
      target: works ? this._pending.get(zone.entity)?.value ?? target : null,
      low: this._number(attr.target_temp_low), high: this._number(attr.target_temp_high),
      tone: works ? this._tone(mode, action) : "",
      status: stateObj?.state === "unknown" ? "Sin datos" : !works ? "Sin conexión" : mode === "off" ? "Apagado" : CLIMATE_ACTIONS[action]?.[0] ?? CLIMATE_MODES[mode]?.[0] ?? mode,
    };
  }

  /* ---- acciones ---- */

  _click(ev) {
    const button = ev.target.closest?.("button");
    if (!button || button.disabled || !this._hass) return;
    const { index, act, mode, fan, preset } = button.dataset;
    const zone = this._config.zones[this._selected];
    const entity_id = zone.entity;
    if (index !== undefined) {
      this._selected = Number(index);
      this._render();
    } else if (act === "up" || act === "down") this._nudge(act === "up" ? 1 : -1);
    else if (act) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: act === "outdoor" ? this._config.outdoor : entity_id } }));
    else if (mode) {
      const known = this._hass.states[entity_id]?.attributes?.hvac_modes ?? [];
      this._call("set_hvac_mode", { entity_id, hvac_mode: zone.heating && mode === "heat" && !known.includes("heat") ? "heat_cool" : mode });
    }
    else if (fan) this._call("set_fan_mode", { entity_id, fan_mode: fan });
    else if (preset) this._call("set_preset_mode", { entity_id, preset_mode: preset });
  }

  // Varias pulsaciones seguidas se envían como una sola orden: hay equipos con un límite diario.
  _nudge(direction) {
    const zone = this._config.zones[this._selected];
    const { target, attr } = this._read(zone);
    if (target === null) return;
    const step = this._number(attr.target_temp_step) || 0.5;
    const value = clamp(Math.round((target + direction * step) / step) * step, attr.min_temp ?? 5, attr.max_temp ?? 35);
    clearTimeout(this._pending.get(zone.entity)?.timer);
    this._pending.set(zone.entity, { value: Number(value.toFixed(2)), timer: setTimeout(() => this._send(zone.entity), SEND_MS) });
    this._render();
  }

  _send(id) {
    const pending = this._pending.get(id);
    if (!pending || pending.sent) return;
    clearTimeout(pending.timer);
    const zone = this._config.zones.find((z) => z.entity === id) ?? {};
    if (this._number(climateView(zone, "", this._hass.states[id]?.attributes).attr.temperature) === pending.value) {
      this._pending.delete(id);
      return;
    }
    Object.assign(pending, { sent: true, until: Date.now() + HOLD_MS });
    setTimeout(() => this._render(), HOLD_MS + 100);
    this._call("set_temperature", { entity_id: id, temperature: Number((pending.value / (zone.target_factor ?? 1)).toFixed(3)) }, () => {
      if (this._pending.get(id) === pending) this._pending.delete(id);
    });
  }

  async _call(service, data, undo) {
    try {
      await this._hass.callService("climate", service, data);
    } catch {
      undo?.();
      const notice = this.shadowRoot.querySelector(".notice");
      notice.textContent = "No se ha podido hacer el cambio";
      notice.hidden = false;
      clearTimeout(this._noticeTimer);
      this._noticeTimer = setTimeout(() => { notice.hidden = true; }, 6000);
      this._render();
    }
  }

  /* ---- historial ---- */

  async _loadHistory(id) {
    const now = Date.now();
    const saved = this._history.get(id);
    if (!this.isConnected || !this._hass.callWS || now - (saved?.at ?? 0) < 5 * 60000) return;
    const entry = { at: now, points: saved?.points ?? null };
    this._history.set(id, entry);
    try {
      const data = await this._hass.callWS({
        type: "history/history_during_period", start_time: new Date(now - DAY_MS).toISOString(), end_time: new Date(now).toISOString(),
        entity_ids: [id], minimal_response: false, no_attributes: false, significant_changes_only: false,
      });
      const zone = this._config.zones.find((z) => z.entity === id) ?? {};
      entry.points = (data?.[id] ?? []).map((p) => {
        const { state, attr } = climateView(zone, p.s, p.a);
        const on = !["unavailable", "unknown", "off"].includes(state);
        return {
          at: Math.max(p.lu * 1000, now - DAY_MS), on, action: attr.hvac_action,
          now: this._number(attr.current_temperature), target: this._number(attr.temperature), tone: on ? this._tone(state, attr.hvac_action) : "",
        };
      });
    } catch {
      entry.points = null;
    }
    this._render();
  }

  /* ---- pintado ---- */

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const zones = this._config.zones.map((z) => this._read(z));
    const zone = zones[this._selected];
    $(".name").textContent = zones.length > 1 || this._config.name !== "Climatización" ? this._config.name : zone.name;
    const outdoor = this._number(this._hass.states[this._config.outdoor]?.state);
    $(".outdoor").hidden = outdoor === null;
    $(".outdoor b").textContent = this._degrees(outdoor);

    $(".zones").hidden = zones.length < 2;
    this.shadowRoot.querySelectorAll(".zone").forEach((el, i) => {
      el.className = `zone ${zones[i].tone} ${i === this._selected ? "on" : ""}`;
      el.setAttribute("aria-pressed", String(i === this._selected));
      el.querySelector("span").textContent = zones[i].name;
      el.querySelector("b").textContent = this._degrees(zones[i].now);
      el.querySelector("small").textContent = zones[i].status;
    });
    this._renderDial($, zone);
    this._renderOptions($, zone);
    const { entity } = this._config.zones[this._selected];
    this._renderHistory($, this._history.get(entity)?.points);
    this._loadHistory(entity);
  }

  _renderDial($, zone) {
    const { attr, mode, now, target } = zone;
    const running = zone.works && mode !== "off";
    const range = running && target === null && zone.low !== null && zone.high !== null;
    $(".root").className = `root ${zone.tone} ${zone.action && zone.action !== "idle" && zone.tone ? "working" : ""}`;
    const min = this._number(attr.min_temp) ?? 5;
    const max = this._number(attr.max_temp) ?? 35;
    const share = (t) => clamp((t - min) / (max - min || 1), 0, 1);
    const place = (el, t) => {
      el.style.display = t === null ? "none" : "";
      if (t !== null) el.setAttribute("transform", `translate(${dialPoint(share(t)).join(" ")})`);
    };
    const goal = running ? target : null;
    place($(".now"), now);
    place($(".goal"), goal);
    const [from, to] = range ? [zone.low, zone.high] : [now, goal];
    const drawn = from !== null && to !== null && share(from) !== share(to);
    $(".span").style.display = drawn ? "" : "none";
    if (drawn) $(".span").setAttribute("d", dialArc(share(from), share(to)));

    $(".face small").textContent = zone.status;
    $(".face small").classList.toggle("calm", !zone.tone);
    $(".face b").textContent = this._degrees(now);
    $(".face span").hidden = !range && goal === null;
    $(".face i").textContent = range ? `${this._degrees(zone.low)} – ${this._degrees(zone.high)}` : this._degrees(goal);
    $(".dial").setAttribute("aria-label", `${zone.name}: ${zone.status}`);
    for (const el of this.shadowRoot.querySelectorAll(".step")) el.disabled = goal === null || goal === (el.dataset.act === "up" ? max : min);

    const idle = zone.action === "idle" && now !== null && goal !== null;
    $(".hint").textContent = idle && mode === "heat" && now >= goal ? "Ya hace más calor del que pides"
      : idle && mode === "cool" && now <= goal ? "Ya hace más fresco del que pides" : "";
    $(".hint").hidden = !$(".hint").textContent;
  }

  _renderOptions($, zone) {
    const { attr, mode, works } = zone;
    const fill = (box, items, make) => {
      const key = JSON.stringify(items);
      if (box.dataset.key !== key) {
        box.dataset.key = key;
        box.replaceChildren(...items.map(make));
      }
      for (const el of box.children) el.disabled = !works;
    };
    const mark = (box, key, value) => {
      for (const el of box.children) {
        el.classList.toggle("on", el.dataset[key] === value);
        el.setAttribute("aria-pressed", String(el.dataset[key] === value));
      }
    };
    const known = Object.keys(CLIMATE_MODES).filter((m) => attr.hvac_modes?.includes(m));
    $(".modes").hidden = !works || known.length < 2;
    $(".modes").classList.toggle("many", known.length > 5);
    fill($(".modes"), known, (name) => {
      const [label, image, tone] = CLIMATE_MODES[name];
      const button = document.createElement("button");
      button.className = `mode ${tone}`;
      button.dataset.mode = name;
      button.innerHTML = plainIcon(CLIMATE_ICONS[image]);
      button.append(name === "auto" && known.includes("heat_cool") ? "Programa" : label);
      return button;
    });
    mark($(".modes"), "mode", mode);

    const choices = (sel, key, items, labels, current) => {
      const box = $(`${sel} .choices`);
      $(sel).hidden = !works || mode === "off" || items.length < 2;
      fill(box, items, (name) => {
        const button = document.createElement("button");
        button.dataset[key] = name;
        button.textContent = labels[name.toLowerCase()] ?? name;
        return button;
      });
      mark(box, key, current);
    };
    choices(".fan", "fan", attr.fan_modes ?? [], CLIMATE_FANS, attr.fan_mode);
    let presets = attr.preset_modes ?? [];
    // Los estados intermedios solo salen cuando están puestos.
    if (presets.includes("manual")) presets = presets.filter((p) => !["none", "temporary_manual"].includes(p) || p === attr.preset_mode);
    else presets = [...presets].sort((a, b) => (b === "none") - (a === "none"));
    choices(".preset", "preset", presets, CLIMATE_PRESETS, attr.preset_mode);
  }

  _renderHistory($, points) {
    const temps = (points ?? []).filter((p) => p.now !== null);
    $(".panel").hidden = temps.length < 2;
    if (temps.length < 2) return;
    const now = Date.now();
    const start = now - DAY_MS;
    const x = (at) => clamp((at - start) / DAY_MS, 0, 1) * 240;
    const values = temps.map((p) => p.now);
    let [lo, hi] = [Math.min(...values), Math.max(...values)];
    const [coldest, hottest] = [lo, hi];
    // El objetivo se dibuja solo si cae cerca; si no, aplastaría la curva.
    const near = points.filter((p) => p.target !== null && p.on && p.target > lo - 4 && p.target < hi + 4);
    if (near.length) [lo, hi] = [Math.min(lo, ...near.map((p) => p.target)), Math.max(hi, ...near.map((p) => p.target))];
    const pad = Math.max(0, 3 - (hi - lo)) / 2;
    const y = (t) => 6 + (1 - (t - lo + pad) / (hi - lo + 2 * pad)) * 70;
    const end = (i) => points[i + 1]?.at ?? now;

    let curve = "";
    let target = "";
    const runs = [];
    let ran = 0;
    let open = false;
    points.forEach((p, i) => {
      if (p.now !== null) curve += `${open ? "L" : "M"}${x(p.at).toFixed(1)} ${y(p.now).toFixed(1)}`;
      open = p.now !== null;
      if (near.includes(p)) {
        const height = y(p.target).toFixed(1);
        target += `${near.includes(points[i - 1]) ? `V${height}` : `M${x(p.at).toFixed(1)} ${height}`}H${x(end(i)).toFixed(1)}`;
      }
      if (p.tone) {
        ran += end(i) - p.at;
        const last = runs.at(-1);
        if (last?.tone === p.tone && last.to === p.at) last.to = end(i);
        else runs.push({ tone: p.tone, from: p.at, to: end(i) });
      }
    });
    if (open) curve += `H${x(now)}`;
    $(".curve").setAttribute("d", curve);
    $(".target").setAttribute("d", target);
    $(".key").hidden = !target;
    $(".runs").innerHTML = runs.map((run) => `<rect class="${run.tone}" x="${x(run.from).toFixed(2)}" y="0" width="${Math.max(0.5, x(run.to) - x(run.from)).toFixed(2)}" height="100"/>`).join("");
    const minutes = Math.round(ran / 60000);
    $(".ran").textContent = minutes < 1 ? "No ha funcionado" : `${points.some((p) => p.action) ? "Ha funcionado" : "Encendido"} ${minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`}`;

    const starts = minutes < 1 ? null : countStarts(points, this._config.zones[this._selected].heating);
    $(".starts").hidden = !starts;
    if (starts) $(".starts").textContent = `${starts.guess ? "≈ " : ""}${starts.count} ${starts.count === 1 ? "arranque" : "arranques"}`;

    const marks = [temps.find((p) => p.now === hottest), temps.findLast((p) => p.now === coldest)].filter((p, i, all) => all.findIndex((q) => q.now === p.now) === i);
    $(".peaks").innerHTML = marks.map((p, i) => {
      const left = (x(p.at) / 240) * 100;
      return `<i style="left:${left}%;top:${y(p.now)}%"></i><span class="${i ? "low" : ""}" style="left:${clamp(left, 6, 94)}%;top:${y(p.now)}%">${this._degrees(p.now)}</span>`;
    }).join("");
    const hour = new Intl.DateTimeFormat("es-ES", { hour: "numeric", hourCycle: "h23", timeZone: this._hass.config?.time_zone });
    $(".ticks").innerHTML = [24, 16, 8, 0].map((h) => `<span>${h ? `${Number.parseInt(hour.format(now - h * HOUR_MS), 10)} h` : "Ahora"}</span>`).join("");
  }
}

if (!customElements.get("clima-card")) {
  customElements.define("clima-card", ClimaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "clima-card",
    name: "Climatización",
    description: "Calefacción y aire acondicionado: temperatura, objetivo, modos y las últimas 24 horas.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`clima-card ${VERSION}`);
}

/* ------------------------------------------------------------- ambiente-card */

const ROOM_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --blue: #38bdf8; --heat: #e8650f; --wet: #3b82f6; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; border-radius: 10px; }
  svg { display: block; }
  .root { overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 14px 16px; border-radius: inherit; background: var(--bg);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent); display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; color: var(--text); font-size: 14px; line-height: 1.300; }
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .name { min-width: 0; font-size: 16px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .when { flex: none; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .values { display: flex; justify-content: space-between; align-items: end; gap: 12px; }
  .value { min-width: 0; display: grid; gap: 1px; }
  .value.wet { text-align: right; }
  .value b { font-size: 32px; line-height: 1.050; font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .wet b { font-size: 22px; line-height: 1.200; }
  .value small { font-size: 12px; color: var(--muted); white-space: nowrap; }
  .value small::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 50%; background: var(--tone); }
  .heat { --tone: var(--heat); } .wet { --tone: var(--wet); }
  .plots { position: relative; display: grid; gap: 6px; touch-action: pan-y; cursor: crosshair; }
  .plot { position: relative; height: 84px; }
  .plot.wet { height: 40px; }
  .plot svg { width: 100%; height: 100%; overflow: visible; }
  .plot path { vector-effect: non-scaling-stroke; }
  .line { fill: none; stroke: var(--tone); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .area { fill: var(--tone); opacity: .13; }
  .plot i { position: absolute; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--tone); box-shadow: 0 0 0 2px var(--paper); }
  .plot i.last::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: var(--tone); animation: ping 2.400s ease-out infinite; }
  @keyframes ping { from { opacity: .6; transform: scale(1); } to { opacity: 0; transform: scale(3); } }
  .plot span { position: absolute; transform: translate(-50%, -100%); margin-top: -6px; font-size: 12px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .plot span.low { transform: translateX(-50%); margin-top: 5px; }
  .cross { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--muted); pointer-events: none; }
  .ticks { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); }
  .empty { font-size: 13px; color: var(--muted); }
  [hidden] { display: none !important; }
${PLAIN_STYLE}
  @container (max-width: 260px) { .root { padding: 12px; } .values { align-items: start; } .value small { white-space: normal; } .value b { font-size: 26px; } .wet b { font-size: 18px; } }
  @media (prefers-reduced-motion: reduce) { .plot i.last::after { animation: none; opacity: 0; } }
`;

const ROOM_TEMPLATE = `
  <style>${ROOM_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head"><div class="name"></div><div class="when"></div></div>
      <div class="values">
        <button class="value heat" data-key="temperature"><b></b><small></small></button>
        <button class="value wet" data-key="humidity"><b></b><small></small></button>
      </div>
      <div class="plots"><div class="plot heat" data-key="temperature"></div><div class="plot wet" data-key="humidity"></div><div class="cross" hidden></div></div>
      <div class="ticks"></div>
      <div class="empty" hidden>Aún no hay historial</div>
    </div>
  </ha-card>
`;

class AmbienteCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = ROOM_TEMPLATE;
    this._points = {};
    const plots = this.shadowRoot.querySelector(".plots");
    this.shadowRoot.addEventListener("click", (ev) => {
      const key = ev.target.closest(".value")?.dataset.key;
      if (key) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config[key] } }));
    });
    const point = (ev) => {
      const box = plots.getBoundingClientRect();
      this._pointer = box.width ? clamp((ev.clientX - box.left) / box.width, 0, 1) : null;
      this._renderValues();
    };
    plots.addEventListener("pointerdown", point);
    plots.addEventListener("pointermove", point);
    for (const name of ["pointerleave", "pointercancel"]) plots.addEventListener(name, () => { this._pointer = null; this._renderValues(); });
  }

  setConfig(config) {
    if (!config?.temperature?.startsWith?.("sensor.")) throw new Error("Indica el sensor de temperatura en temperature");
    if (config.humidity && !config.humidity.startsWith?.("sensor.")) throw new Error("humidity debe ser un sensor");
    this._config = { name: "Habitación", ...config };
    applyTheme(this, this._config);
    this._points = {};
    this._loaded = 0;
    this._pointer = null;
    this._render();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!old || this._keys().some((key) => old.states[this._config[key]] !== hass.states[this._config[key]])) this._render();
    else this._load();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._render(), 60000);
    this._render();
  }

  disconnectedCallback() { clearInterval(this._timer); }

  getCardSize() { return 5; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const find = (kind) => Object.keys(hass?.states ?? {}).find((id) => id.startsWith("sensor.") && hass.states[id].attributes.device_class === kind);
    return { temperature: find("temperature") ?? "", humidity: find("humidity") };
  }

  static getConfigForm() {
    const labels = { theme_colors: "Colores del panel", name: "Nombre", temperature: "Temperatura", humidity: "Humedad" };
    const sensor = (kind) => ({ entity: { filter: { domain: "sensor", device_class: kind } } });
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "temperature", required: true, selector: sensor("temperature") },
        { name: "humidity", selector: sensor("humidity") },
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  _keys() { return ["temperature", "humidity"].filter((key) => this._config?.[key]); }
  _number(value) { return value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value); }
  _show(key, value) { return value === null ? "—" : key === "humidity" ? `${formatNumber(this._hass, value, 0)} %` : `${formatNumber(this._hass, value, 1)}°`; }

  async _load() {
    const now = Date.now();
    if (!this.isConnected || !this._config || !this._hass?.callWS || now - (this._loaded ?? 0) < 5 * 60000) return;
    this._loaded = now;
    const config = this._config;
    try {
      const data = await this._hass.callWS({
        type: "history/history_during_period", start_time: new Date(now - DAY_MS).toISOString(), end_time: new Date(now).toISOString(),
        entity_ids: this._keys().map((key) => config[key]), minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      if (config !== this._config) return;
      for (const key of this._keys()) this._points[key] = (data?.[config[key]] ?? []).map((p) => ({ at: Math.max((p.lu ?? p.lc) * 1000, now - DAY_MS), value: this._number(p.s) }));
    } catch {
      // Se queda lo último que se pudo leer.
    }
    this._render();
  }

  // El historial más el valor de ahora, que puede ser posterior a la última lectura.
  _series(key) {
    const points = this._points[key] ?? [];
    const state = this._hass.states[this._config[key]];
    const at = Date.parse(state?.last_updated ?? "");
    return points.length && at > points.at(-1).at ? [...points, { at, value: this._number(state.state) }] : points;
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $(".name").textContent = this._config.name;
    $(".values .wet").hidden = !this._config.humidity;
    this._drawn = { end: Date.now(), series: {} };
    let any = false;
    for (const key of ["temperature", "humidity"]) any = this._renderPlot(key) || any;
    $(".plots").hidden = $(".ticks").hidden = !any;
    $(".empty").hidden = any;
    const hour = new Intl.DateTimeFormat("es-ES", { hour: "numeric", hourCycle: "h23", timeZone: this._hass.config?.time_zone });
    $(".ticks").innerHTML = [24, 16, 8, 0].map((h) => `<span>${h ? `${Number.parseInt(hour.format(this._drawn.end - h * HOUR_MS), 10)} h` : "Ahora"}</span>`).join("");
    this._renderValues();
    this._load();
  }

  _renderPlot(key) {
    const box = this.shadowRoot.querySelector(`.plot[data-key=${key}]`);
    const { end } = this._drawn;
    const start = end - DAY_MS;
    const points = this._config[key] ? this._series(key).filter((p, i, all) => (all[i + 1]?.at ?? end) > start).map((p) => ({ ...p, at: Math.max(p.at, start) })) : [];
    const real = points.filter((p) => p.value !== null);
    box.hidden = real.length < 2;
    if (real.length < 2) return false;
    const values = real.map((p) => p.value);
    const [lo, hi] = [Math.min(...values), Math.max(...values)];
    // Un mínimo de escala, para que una décima no parezca un salto.
    const pad = Math.max(0, (key === "humidity" ? 10 : 2) - (hi - lo)) / 2;
    const top = key === "humidity" ? 10 : 22;
    const foot = key === "humidity" ? 90 : 76;
    const x = (at) => ((at - start) / DAY_MS) * 100;
    const y = (v) => foot - ((v - lo + pad) / (hi - lo + 2 * pad)) * (foot - top);
    const parts = [];
    for (const p of points) {
      if (p.value === null) parts.push([]);
      else {
        if (!parts.length) parts.push([]);
        parts.at(-1).push([x(p.at), y(p.value)]);
      }
    }
    if (points.at(-1).value !== null) parts.at(-1).push([100, y(points.at(-1).value)]);
    const drawn = parts.filter((part) => part.length);
    const line = drawn.map((part) => `M${part.map(([a, b]) => `${a.toFixed(2)} ${b.toFixed(2)}`).join("L")}`);
    const area = drawn.map((part, i) => `${line[i]}V100H${part[0][0].toFixed(2)}Z`);
    let marks = "";
    if (key === "temperature") {
      const peaks = [[real.find((p) => p.value === hi), ""], [real.findLast((p) => p.value === lo), "low"]];
      marks = peaks.filter(([p], i) => !i || p.value !== peaks[0][0].value)
        .map(([p, kind]) => `<i style="left:${x(p.at)}%;top:${y(p.value)}%"></i><span class="${kind}" style="left:${clamp(x(p.at), 6, 94)}%;top:${y(p.value)}%">${this._show(key, p.value)}</span>`).join("");
    }
    if (points.at(-1).value !== null) marks += `<i class="last" style="left:100%;top:${y(points.at(-1).value)}%"></i>`;
    box.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${area.join("")}"/><path class="line" d="${line.join("")}"/></svg>${marks}`;
    this._drawn.series[key] = points;
    return true;
  }

  _at(key, at) { return this._drawn.series[key]?.findLast((p) => p.at <= at)?.value ?? null; }

  _renderValues() {
    if (!this._drawn) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const picked = this._pointer ?? null;
    const at = picked === null ? this._drawn.end : this._drawn.end - (1 - picked) * DAY_MS;
    $(".cross").hidden = picked === null;
    if (picked !== null) $(".cross").style.left = `${picked * 100}%`;
    $(".when").textContent = picked === null ? "Últimas 24 horas" : `A las ${new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: this._hass.config?.time_zone }).format(at)}`;
    const words = { temperature: "Temperatura", humidity: "Humedad" };
    for (const key of this._keys()) {
      const live = this._number(this._hass.states[this._config[key]]?.state);
      const value = picked === null ? live : this._at(key, at);
      const before = this._at(key, at - HOUR_MS);
      const change = value === null || before === null ? 0 : value - before;
      const step = key === "humidity" ? 2 : 0.2;
      const trend = picked !== null ? "" : value === null ? " · sin conexión" : change >= step ? " · subiendo" : change <= -step ? " · bajando" : "";
      $(`.value[data-key=${key}] b`).textContent = this._show(key, value);
      $(`.value[data-key=${key}] small`).textContent = words[key] + trend;
    }
  }
}

if (!customElements.get("ambiente-card")) {
  customElements.define("ambiente-card", AmbienteCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "ambiente-card",
    name: "Ambiente",
    description: "Temperatura y humedad de una habitación, con la curva de las últimas 24 horas.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`ambiente-card ${VERSION}`);
}

/* ---------------------------------------------------------------- luces-card */

const LIGHT_HOLD_MS = 8000;
const LONG_PRESS_MS = 500;

const LIGHTS_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --lit: #fbbf24; --warn: #fb923c; --blue: #38bdf8; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  button:disabled { cursor: not-allowed; }
  svg { display: block; }
  .root { position: relative; overflow: hidden; height: 100%; box-sizing: border-box; align-content: start; padding: 16px;
    border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent); background: var(--bg);
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }

  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .title { min-width: 0; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .summary { font-size: 13px; color: var(--muted); }
  .summary.on { color: var(--lit); font-weight: 600; }
  .alloff { flex: none; display: flex; align-items: center; gap: 7px; padding: 8px 13px; border-radius: 99px; font-size: 13px; font-weight: 600; background: color-mix(in srgb, var(--ink) 12%, transparent); transition: opacity .3s; }
  .alloff svg { width: 17px; height: 17px; }
  .alloff:disabled { opacity: .35; }
  .notice { padding: 9px 13px; border-radius: 12px; font-weight: 600; color: var(--warn); background: color-mix(in srgb, var(--warn) 14%, transparent); }

  .groups { display: grid; gap: 12px; }
  .group { display: grid; gap: 8px; }
  .group h3 { margin: 0; font-size: 13px; font-weight: 400; color: var(--muted); }
  .tiles { display: grid; grid-auto-flow: dense; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .tile { position: relative; overflow: hidden; border-radius: 15px; background: var(--panel); transition: background .4s, box-shadow .4s; --glow: var(--lit); }
  .tile.wide { grid-column: 1 / -1; }
  .tile.on { background: linear-gradient(120deg, color-mix(in srgb, var(--glow) 30%, transparent), color-mix(in srgb, var(--glow) 9%, transparent)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--glow) 42%, transparent); }
  .toggle { display: grid; grid-template-columns: 38px minmax(0, 1fr); align-items: center; gap: 0 10px; width: 100%; padding: 11px 12px;
    touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .toggle:not(:disabled):active .bulb { transform: scale(.92); }
  .bulb { grid-row: span 2; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: color-mix(in srgb, var(--ink) 8%, transparent); color: #94a3b8; transition: background .4s, color .4s, transform .15s; --mdc-icon-size: 21px; }
  .bulb svg { width: 21px; height: 21px; }
  .on .bulb { background: var(--glow); color: #1b2a3f; animation: glow 3.500s ease-in-out infinite; }
  @keyframes glow { 0%, 100% { box-shadow: 0 0 8px color-mix(in srgb, var(--glow) 40%, transparent); } 50% { box-shadow: 0 0 20px color-mix(in srgb, var(--glow) 75%, transparent); } }
  .toggle b { align-self: end; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .toggle small { align-self: start; font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .on .toggle small { color: var(--text); }
  .on.long .toggle small { color: var(--warn); font-weight: 600; }
  .gone { opacity: .5; }

  .dimmer { display: block; padding: 0 12px 12px; }
  input { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 26px; margin: 0; background: none; cursor: pointer; touch-action: pan-y; border-radius: 8px; }
  input::-webkit-slider-runnable-track { height: 10px; border-radius: 5px; background: linear-gradient(90deg, var(--fill) var(--level), color-mix(in srgb, var(--ink) 12%, transparent) var(--level)); }
  input::-moz-range-track { height: 10px; border-radius: 5px; background: linear-gradient(90deg, var(--fill) var(--level), color-mix(in srgb, var(--ink) 12%, transparent) var(--level)); }
  input::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: -6px; border-radius: 50%; background: var(--text); box-shadow: 0 1px 5px #0008; }
  input::-moz-range-thumb { width: 22px; height: 22px; border: 0; border-radius: 50%; background: var(--text); box-shadow: 0 1px 5px #0008; }
  .tile { --fill: #64748b; } .tile.on { --fill: var(--glow); }
  [hidden] { display: none !important; }

  @container (max-width: 335px) {
    .root { padding: 14px; }
    .toggle { grid-template-columns: 32px minmax(0, 1fr); gap: 0 8px; padding: 10px 9px; }
    .bulb { width: 32px; height: 32px; }
  }
${PLAIN_STYLE}
  @container (max-width: 300px) { .tiles { grid-template-columns: minmax(0, 1fr); } }
  @media (prefers-reduced-motion: reduce) { .on .bulb { animation: none; } }
`;

const LIGHTS_TEMPLATE = `
  <style>${LIGHTS_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head">
        <div class="title"><div class="name"></div><div class="summary"></div></div>
        <button class="alloff">${plainIcon(CLIMATE_ICONS.off)}Apagar todas</button>
      </div>
      <div class="notice" role="alert" hidden></div>
      <div class="groups"></div>
    </div>
  </ha-card>
`;

class LucesCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = LIGHTS_TEMPLATE;
    this._pending = new Map();
    this._tiles = [];
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => this._click(ev));
    root.addEventListener("input", (ev) => this._slide(ev, false));
    root.addEventListener("change", (ev) => this._slide(ev, true));
    // Pulsación larga: abre la ficha de la luz.
    root.addEventListener("pointerdown", (ev) => {
      const id = ev.target.closest?.(".toggle")?.dataset.entity;
      this._held = false;
      clearTimeout(this._press);
      if (!id || ev.button) return;
      this._from = [ev.clientX, ev.clientY];
      this._press = setTimeout(() => {
        this._held = true;
        this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
      }, LONG_PRESS_MS);
    });
    root.addEventListener("pointermove", (ev) => {
      if (this._from && Math.hypot(ev.clientX - this._from[0], ev.clientY - this._from[1]) > 10) clearTimeout(this._press);
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) root.addEventListener(type, () => clearTimeout(this._press));
    root.addEventListener("contextmenu", (ev) => { if (ev.target.closest?.(".toggle")) ev.preventDefault(); });
  }

  setConfig(config) {
    if (!Array.isArray(config?.lights) || !config.lights.length) throw new Error("Indica al menos una luz en lights");
    const lights = config.lights.map((l) => (typeof l === "string" ? { entity: l } : l));
    if (lights.some((l) => !/^(light|switch|input_boolean)\./.test(l?.entity ?? ""))) throw new Error("Cada elemento de lights necesita una entidad light, switch o input_boolean");
    const merged = { name: "Luces", all_off: true, long_hours: 8, ...config, lights };
    merged.long_hours = Number(merged.long_hours);
    if (!Number.isFinite(merged.long_hours)) throw new Error("long_hours tiene que ser un número");
    this._config = merged;
    applyTheme(this, this._config);
    this._build();
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._render(), 30000);
    this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._press);
    clearTimeout(this._noticeTimer);
  }

  getCardSize() { return 2 + Math.ceil((this._config?.lights.length ?? 2) / 2); }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("light.") && hass.states[id].state !== "unavailable" && !hass.states[id].attributes?.entity_id);
    return { lights: ids.slice(0, 6).map((entity) => ({ entity })) };
  }

  static getConfigForm() {
    const labels = { theme_colors: "Colores del panel", name: "Nombre", lights: "Luces", all_off: "Botón de apagar todas", long_hours: "Avisar si lleva encendida (horas; 0 para no avisar)" };
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "lights", required: true, selector: { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
          entity: { label: "Luz", required: true, selector: { entity: { filter: { domain: ["light", "switch", "input_boolean"] } } } },
          name: { label: "Nombre", selector: { text: {} } }, group: { label: "Zona", selector: { text: {} } }, icon: { label: "Icono", selector: { icon: {} } },
        } } } },
        { name: "all_off", selector: { boolean: {} } },
        { name: "long_hours", selector: { number: { min: 0, max: 72, step: 1, mode: "box" } } },
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- lectura ---- */

  _read(light) {
    const stateObj = this._hass.states[light.entity];
    const attr = stateObj?.attributes ?? {};
    const works = Boolean(stateObj) && !["unavailable", "unknown"].includes(stateObj.state);
    const real = { on: works && stateObj.state === "on", level: works && stateObj.state === "on" && attr.brightness ? Math.max(1, Math.round((attr.brightness / 255) * 100)) : 0 };
    const pending = this._pending.get(light.entity);
    const reached = pending && real.on === pending.on && (pending.level === undefined || Math.abs(real.level - pending.level) <= 1);
    if (pending && !pending.dragging && (reached || Date.now() > pending.until)) this._pending.delete(light.entity);
    const wanted = works ? this._pending.get(light.entity) : null;
    const on = wanted?.on ?? real.on;
    return {
      works, on, dims: works && (attr.supported_color_modes ?? []).some((m) => m !== "onoff"),
      level: on ? wanted?.level ?? real.level : 0,
      since: on && !wanted ? new Date(stateObj.last_changed).getTime() : NaN,
      color: on && attr.color_mode !== "color_temp" && Array.isArray(attr.rgb_color) ? `rgb(${attr.rgb_color.map(Number).join(",")})` : "",
      name: light.name || attr.friendly_name || light.entity,
    };
  }

  _time(ms) {
    const minutes = Math.floor(ms / 60000);
    if (!(minutes >= 1)) return "";
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h`;
    return `${Math.floor(minutes / 1440)} días`;
  }

  /* ---- acciones ---- */

  _click(ev) {
    const button = ev.target.closest?.("button");
    if (!button || button.disabled || !this._hass) return;
    if (this._held) {
      this._held = false;
      return;
    }
    if (button.classList.contains("alloff")) {
      const ids = this._config.lights.filter((l) => this._read(l).on).map((l) => l.entity);
      if (ids.length) this._send(ids, false);
      return;
    }
    const light = this._config.lights.find((l) => l.entity === button.dataset.entity);
    if (light) this._send([light.entity], !this._read(light).on);
  }

  _slide(ev, done) {
    const id = ev.target.dataset?.entity;
    if (!id || !this._hass) return;
    const level = Number(ev.target.value);
    if (done) this._send([id], level > 0, level || undefined);
    else {
      this._pending.set(id, { on: level > 0, level, dragging: true });
      this._render();
    }
  }

  async _send(ids, on, level) {
    const entry = { on, level, until: Date.now() + LIGHT_HOLD_MS };
    for (const id of ids) this._pending.set(id, entry);
    this._render();
    setTimeout(() => this._render(), LIGHT_HOLD_MS + 100);
    try {
      if (level) await this._hass.callService("light", "turn_on", { entity_id: ids[0], brightness_pct: level });
      else await this._hass.callService("homeassistant", on ? "turn_on" : "turn_off", { entity_id: ids });
    } catch {
      for (const id of ids) if (this._pending.get(id) === entry) this._pending.delete(id);
      const notice = this.shadowRoot.querySelector(".notice");
      notice.textContent = "No se ha podido hacer el cambio";
      notice.hidden = false;
      clearTimeout(this._noticeTimer);
      this._noticeTimer = setTimeout(() => { notice.hidden = true; }, 6000);
      this._render();
    }
  }

  /* ---- pintado ---- */

  _build() {
    const groups = new Map();
    this._tiles = this._config.lights.map((light) => {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.innerHTML = `<button class="toggle"><span class="bulb">${icon("light")}</span><b></b><small></small></button><label class="dimmer" hidden><input type="range" min="0" max="100" step="1"></label>`;
      tile.querySelector(".toggle").dataset.entity = light.entity;
      tile.querySelector("input").dataset.entity = light.entity;
      if (light.icon) {
        const image = document.createElement("ha-icon");
        image.setAttribute("icon", light.icon);
        image.icon = light.icon;
        tile.querySelector(".bulb").replaceChildren(image);
      }
      const key = light.group ?? "";
      groups.set(key, [...(groups.get(key) ?? []), tile]);
      return tile;
    });
    const box = this.shadowRoot.querySelector(".groups");
    box.replaceChildren(...[...groups].map(([name, tiles]) => {
      const group = document.createElement("div");
      group.className = "group";
      if (name) group.append(Object.assign(document.createElement("h3"), { textContent: name }));
      const grid = Object.assign(document.createElement("div"), { className: "tiles" });
      grid.append(...tiles);
      group.append(grid);
      return group;
    }));
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const lights = this._config.lights.map((l) => this._read(l));
    const lit = lights.filter((l) => l.on).length;
    $(".name").textContent = this._config.name;
    $(".summary").textContent = !lit ? "Todo apagado" : lit === 1 ? "1 encendida" : `${lit} encendidas`;
    $(".summary").classList.toggle("on", lit > 0);
    $(".alloff").hidden = !this._config.all_off;
    $(".alloff").disabled = !lit;

    lights.forEach((light, i) => {
      const tile = this._tiles[i];
      const spent = Date.now() - light.since;
      const slider = tile.querySelector("input");
      tile.classList.toggle("on", light.on);
      tile.classList.toggle("wide", light.dims);
      tile.classList.toggle("gone", !light.works);
      tile.classList.toggle("long", this._config.long_hours > 0 && spent >= this._config.long_hours * HOUR_MS);
      tile.style.setProperty("--glow", light.color || "var(--lit)");
      tile.querySelector("b").textContent = light.name;
      tile.querySelector("small").textContent = !light.works ? "Sin conexión" : !light.on ? "Apagada"
        : [light.dims && light.level ? `${light.level} %` : "", this._time(spent) && `Lleva ${this._time(spent)}`].filter(Boolean).join(" · ") || "Encendida";
      tile.querySelector(".toggle").disabled = !light.works;
      tile.querySelector(".toggle").setAttribute("aria-pressed", String(light.on));
      tile.querySelector(".dimmer").hidden = !light.dims;
      slider.setAttribute("aria-label", `Intensidad de ${light.name}`);
      if (Number(slider.value) !== light.level) slider.value = light.level;
      // El color llega hasta el centro del tirador.
      slider.style.setProperty("--level", `calc(11px + (100% - 22px) * ${light.level / 100})`);
    });
  }
}

if (!customElements.get("luces-card")) {
  customElements.define("luces-card", LucesCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "luces-card",
    name: "Luces",
    description: "Todas las luces por zonas, con intensidad, tiempo encendidas y un botón para apagarlas todas.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`luces-card ${VERSION}`);
}

/* ------------------------------------------------------------------- dia-card */

const BIN_REFRESH_MS = 15 * 60000;
// Cada cubo con el color de su contenedor.
const BINS = [
  [/envas|pl[aá]stic|packag/i, "#facc15"],
  [/org[aàá]n|compost/i, "#c08a5a"],
  [/pap[eé]|cart[oór]|cardboard/i, "#60a5fa"],
  [/vidr|glass/i, "#4ade80"],
];
const BIN_OTHER = "#a3b1c6";
const DAY_ICONS = {
  bin: '<path d="M5 7.500h14M9.500 7V4.500h5V7M6.700 7.500l1 12.500h8.600l1-12.500M10.300 11v5.500M13.700 11v5.500"/>',
  check: '<path d="m6 12.500 4 4 8-9"/>',
  plus: '<path d="M12 5.500v13M5.500 12h13"/>',
};

const DAY_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --ok: #34d399; --warn: #fb923c; --blue: #38bdf8; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  button:disabled { cursor: not-allowed; opacity: .4; }
  svg { display: block; }
  .root { height: 100%; box-sizing: border-box; align-content: start; padding: 16px; border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent);
    background: var(--bg); display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .date { flex: none; font-size: 13px; color: var(--muted); }
  .date::first-letter { text-transform: uppercase; }
  .notice { padding: 9px 13px; border-radius: 12px; font-weight: 600; color: var(--warn); background: color-mix(in srgb, var(--warn) 14%, transparent); }
  .panel { padding: 13px; border-radius: 15px; background: var(--panel); }
  .quiet { color: var(--muted); }

  .bins { display: grid; gap: 13px; }
  .next { display: flex; align-items: center; gap: 13px; }
  .cans { flex: none; display: flex; gap: 6px; }
  .can { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 14px; background: var(--c); color: #17222f; }
  .can:not(:only-child) { width: 38px; height: 46px; }
  .can svg { width: 26px; height: 26px; }
  .today .can { animation: nudge 5s ease-in-out infinite; }
  .today .can + .can { animation-delay: .15s; }
  .now .can { animation-duration: 2.200s; }
  @keyframes nudge { 0%, 16%, 100% { transform: none; } 4% { transform: translateY(-3px) rotate(-5deg); } 8% { transform: translateY(-3px) rotate(5deg); } 12% { transform: translateY(-1px) rotate(-2deg); } }
  .what { min-width: 0; }
  .what small, .what b, .what span { display: block; }
  .what small { font-size: 13px; color: var(--muted); }
  .what b { font-size: 18px; line-height: 1.250; overflow-wrap: anywhere; }
  .what span { font-size: 13px; color: var(--muted); }
  .now .what small { color: var(--ok); font-weight: 600; }
  .week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
  .day { display: grid; justify-items: center; align-content: start; gap: 2px; padding: 6px 0 7px; border-radius: 10px; font-size: 12px; color: var(--muted); }
  .day b { font-size: 14px; font-weight: 600; color: var(--text); }
  .day.current { background: color-mix(in srgb, var(--ink) 10%, transparent); }
  .marks { display: flex; gap: 3px; height: 8px; margin-top: 3px; }
  .marks i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }

  .people { display: flex; flex-wrap: wrap; gap: 8px; }
  .person { display: flex; align-items: center; gap: 9px; min-width: 0; max-width: 100%; padding: 6px 14px 6px 6px; border-radius: 99px; background: var(--panel); }
  .face { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: color-mix(in srgb, var(--ink) 12%, transparent) center / cover; font-weight: 700; box-shadow: 0 0 0 2px #64748b; }
  .person.home .face { box-shadow: 0 0 0 2px var(--ok); }
  .person div { min-width: 0; }
  .person b, .person small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .person b { font-weight: 600; }
  .person small { font-size: 12px; color: var(--muted); }
  .person.home small { color: var(--ok); }

  .list { display: grid; gap: 8px; }
  .bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .bar b { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar span { flex: none; font-size: 13px; color: var(--muted); }
  .items { display: grid; }
  .item { display: grid; grid-template-columns: 24px minmax(0, 1fr); align-items: center; gap: 11px; width: 100%; padding: 8px 0; }
  .item + .item { border-top: 1px solid color-mix(in srgb, var(--ink) 7%, transparent); }
  .tick { display: grid; place-items: center; box-sizing: border-box; width: 24px; height: 24px; border: 2px solid #7d8ea6; border-radius: 50%; color: transparent; transition: background .25s, border-color .25s; }
  .tick svg { width: 17px; height: 17px; stroke-width: 2.800; }
  .item span:last-child { overflow-wrap: anywhere; transition: color .25s; }
  .done .tick { background: var(--ok); border-color: var(--ok); color: #10261f; }
  .done span:last-child { color: #8496ad; text-decoration: line-through; }
  .links { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 14px; }
  .links button { padding: 5px 0; font-size: 13px; font-weight: 600; color: var(--blue); }
  form { display: grid; grid-template-columns: minmax(0, 1fr) 40px; gap: 8px; margin: 0; }
  input { font: inherit; font-size: 16px; color: inherit; box-sizing: border-box; width: 100%; height: 40px; padding: 0 13px; border: 0; border-radius: 12px; background: color-mix(in srgb, var(--ink) 8%, transparent); }
  input::placeholder { color: var(--muted); opacity: 1; }
  .add { display: grid; place-items: center; height: 40px; border-radius: 12px; background: color-mix(in srgb, var(--ink) 12%, transparent); }
  .add svg { width: 21px; height: 21px; }
  [hidden] { display: none !important; }
${PLAIN_STYLE}
  @container (max-width: 335px) { .root { padding: 14px; } .can, .can:not(:only-child) { width: 34px; height: 42px; } .what b { font-size: 16px; } }
  @media (prefers-reduced-motion: reduce) { .today .can { animation: none; } }
`;

const DAY_TEMPLATE = `
  <style>${DAY_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head"><div class="name"></div><div class="date"></div></div>
      <div class="notice" role="alert" hidden></div>
      <section class="panel bins" hidden>
        <div class="next"><div class="cans"></div><div class="what"><small></small><b></b><span></span></div></div>
        <div class="week"></div>
      </section>
      <section class="people" hidden></section>
      <section class="panel list" hidden>
        <div class="bar"><b></b><span></span></div>
        <div class="items"></div>
        <div class="links"><button class="more"></button><button class="clean">Borrar lo tachado</button></div>
        <form><input maxlength="200" placeholder="Añadir a la lista" aria-label="Añadir a la lista" enterkeyhint="done" autocomplete="off"><button class="add" aria-label="Añadir">${plainIcon(DAY_ICONS.plus)}</button></form>
      </section>
    </div>
  </ha-card>
`;

class DiaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = DAY_TEMPLATE;
    this._events = null;
    this._items = null;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $(".items").addEventListener("click", (ev) => {
      const item = this._items?.find((i) => i.uid === ev.target.closest(".item")?.dataset.uid);
      if (item) this._tick(item);
    });
    $(".more").addEventListener("click", () => { this._all = !this._all; this._renderList(); });
    $(".clean").addEventListener("click", () => this._todo("remove_completed_items", {}));
    $("form").addEventListener("submit", (ev) => { ev.preventDefault(); this._add(); });
    $("input").addEventListener("keydown", (ev) => ev.stopPropagation());
  }

  setConfig(config) {
    const people = (config?.people ?? []).map((p) => (typeof p === "string" ? { entity: p } : p));
    if (!config?.bins && !config?.list && !people.length) throw new Error("Indica al menos bins, list o people");
    if (config.bins && !String(config.bins).startsWith("calendar.")) throw new Error("bins tiene que ser un calendario (calendar.)");
    if (config.list && !String(config.list).startsWith("todo.")) throw new Error("list tiene que ser una lista (todo.)");
    if (people.some((p) => !/^(person|device_tracker)\./.test(p?.entity ?? ""))) throw new Error("Cada elemento de people necesita una entidad person o device_tracker");
    const max = Number(config.max_items ?? 6);
    if (!(max >= 1)) throw new Error("max_items tiene que ser un número mayor que cero");
    const before = this._config;
    this._config = { name: "Día a día", ...config, people, max_items: max };
    applyTheme(this, this._config);
    if (before?.bins !== config.bins) this._events = null;
    if (before?.list !== config.list) { this._items = null; this._unsubscribe(); }
    this._binsAt = 0;
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._update(), 30000);
    this._update();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._noticeTimer);
    this._unsubscribe();
  }

  getCardSize() { return (this._config?.bins ? 3 : 0) + (this._config?.people.length ? 1 : 0) + (this._config?.list ? 4 : 0) + 1; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states ?? {});
    const list = ids.find((id) => id.startsWith("todo."));
    const bins = ids.find((id) => /^calendar\..*(basura|residu|recic|waste|garbage)/.test(id));
    const people = ids.filter((id) => id.startsWith("person."));
    return { ...(bins && { bins }), ...(list && { list }), people: (people.length || bins || list ? people : ["person.ejemplo"]).map((entity) => ({ entity })) };
  }

  static getConfigForm() {
    const labels = { theme_colors: "Colores del panel", name: "Nombre", bins: "Calendario de basuras", list: "Lista", list_name: "Título de la lista", max_items: "Cosas a la vista", people: "Personas" };
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "bins", selector: { entity: { filter: { domain: "calendar" } } } },
        { name: "list", selector: { entity: { filter: { domain: "todo" } } } },
        { name: "list_name", selector: { text: {} } },
        { name: "max_items", selector: { number: { min: 1, max: 30, step: 1, mode: "box" } } },
        { name: "people", selector: { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
          entity: { label: "Persona", required: true, selector: { entity: { filter: { domain: ["person", "device_tracker"] } } } }, name: { label: "Nombre", selector: { text: {} } },
        } } } },
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- datos ---- */

  _update() {
    if (!this._config || !this._hass) return;
    if (this.isConnected) {
      this._loadBins();
      this._subscribe();
    }
    this._render();
  }

  _dayKey(date) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: this._hass.config?.time_zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  }

  async _loadBins() {
    const id = this._config.bins;
    if (!id) return;
    const stamp = `${this._hass.states[id]?.state}|${this._hass.states[id]?.attributes?.start_time}|${this._dayKey(new Date())}`;
    if (Date.now() - (this._binsAt || 0) < BIN_REFRESH_MS && stamp === this._binsStamp) return;
    this._binsAt = Date.now();
    this._binsStamp = stamp;
    // Desde ayer, para no perder lo que cruza la medianoche.
    const range = [-DAY_MS, 9 * DAY_MS].map((ms) => encodeURIComponent(new Date(Date.now() + ms).toISOString()));
    try {
      const events = await this._hass.callApi("GET", `calendars/${id}?start=${range[0]}&end=${range[1]}`);
      if (id !== this._config.bins) return;
      this._events = events.map((e) => {
        const allDay = !e.start?.dateTime;
        return {
          allDay, start: allDay ? NaN : Date.parse(e.start.dateTime), end: allDay ? NaN : Date.parse(e.end?.dateTime ?? e.start.dateTime),
          day: allDay ? e.start?.date : this._dayKey(new Date(e.start.dateTime)),
          kinds: String(e.summary ?? "").split(/\s*[\/,+]\s*|\s+[yi]\s+/).filter(Boolean).map((s) => s[0].toUpperCase() + s.slice(1)),
        };
      }).filter((e) => e.day && e.kinds.length).sort((a, b) => (a.day === b.day ? (a.start || 0) - (b.start || 0) : a.day < b.day ? -1 : 1));
      this._binsFailed = false;
    } catch {
      this._binsFailed = true;
      this._binsAt = Date.now() - BIN_REFRESH_MS + 60000;
    }
    this._render();
  }

  async _subscribe() {
    const id = this._config.list;
    if (!id || this._sub || Date.now() < (this._retryAt || 0)) return;
    const token = this._sub = {};
    try {
      const stop = await this._hass.connection.subscribeMessage((msg) => {
        if (this._sub !== token) return;
        this._items = msg.items ?? [];
        this._renderList();
      }, { type: "todo/item/subscribe", entity_id: id });
      if (this._sub === token) token.stop = stop;
      else stop();
    } catch {
      if (this._sub !== token) return;
      this._sub = null;
      this._retryAt = Date.now() + 60000;
    }
  }

  _unsubscribe() {
    const stop = this._sub?.stop;
    this._sub = null;
    this._retryAt = 0;
    if (stop) Promise.resolve(stop()).catch(() => {});
  }

  /* ---- acciones ---- */

  async _todo(service, data) {
    try {
      await this._hass.callService("todo", service, { entity_id: this._config.list, ...data });
      return true;
    } catch {
      const notice = this.shadowRoot.querySelector(".notice");
      notice.textContent = "No se ha podido cambiar la lista";
      notice.hidden = false;
      clearTimeout(this._noticeTimer);
      this._noticeTimer = setTimeout(() => { notice.hidden = true; }, 6000);
      return false;
    }
  }

  async _tick(item) {
    const before = item.status;
    const status = before === "completed" ? "needs_action" : "completed";
    const put = (value) => {
      this._items = this._items.map((i) => (i.uid === item.uid ? { ...i, status: value } : i));
      this._renderList();
    };
    put(status);
    if (!(await this._todo("update_item", { item: item.uid, status }))) put(before);
  }

  async _add() {
    const input = this.shadowRoot.querySelector("input");
    const text = input.value.trim();
    if (!text || this._adding) return;
    this._adding = true;
    input.value = "";
    // Si falla, lo escrito vuelve a su sitio.
    if (!(await this._todo("add_item", { item: text })) && !input.value) input.value = text;
    this._adding = false;
  }

  /* ---- pintado ---- */

  _make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  _format(date, options) {
    return new Intl.DateTimeFormat(this._hass.locale?.language || "es", { timeZone: this._hass.config?.time_zone, ...options }).format(date);
  }

  _color(kind) { return BINS.find(([re]) => re.test(kind))?.[1] ?? BIN_OTHER; }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $(".name").textContent = this._config.name;
    $(".date").textContent = this._format(new Date(), { weekday: "long", day: "numeric", month: "long" });
    this._renderBins();
    this._renderPeople();
    this._renderList();
  }

  _renderBins() {
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $(".bins").hidden = !this._config.bins;
    if (!this._config.bins) return;
    const now = Date.now();
    // Mediodía de cada día: así los cambios de hora no saltan ninguno.
    const [y, m, d] = this._dayKey(new Date()).split("-").map(Number);
    const days = Array.from({ length: 9 }, (_, i) => new Date(Date.UTC(y, m - 1, d + i, 12)));
    const keys = days.map((day) => day.toISOString().slice(0, 10));
    const pending = (this._events ?? []).filter((e) => (e.allDay ? e.day >= keys[0] : e.end > now));
    const first = pending[0];
    const group = first ? pending.filter((e) => e.day === first.day) : [];
    const kinds = [...new Set(group.flatMap((e) => e.kinds))];
    const active = Boolean(first && !first.allDay && first.start <= now);
    const hour = (ms) => this._format(ms, { hour: "2-digit", minute: "2-digit" });

    const signature = JSON.stringify([first, kinds, active, keys[0], this._events?.length, this._binsFailed, Math.floor(now / 60000)]);
    if (signature === this._binsDrawn) return;
    this._binsDrawn = signature;

    $(".next").classList.toggle("today", Boolean(first && (first.day <= keys[0])));
    $(".next").classList.toggle("now", active);
    $(".cans").replaceChildren(...(kinds.length ? kinds.slice(0, 3) : [""]).map((kind) => {
      const can = this._make("div", "can");
      can.style.setProperty("--c", kind ? this._color(kind) : "#ffffff24");
      can.innerHTML = plainIcon(DAY_ICONS.bin);
      return can;
    }));
    const text = (small, main, under) => {
      $(".what small").textContent = small;
      $(".what b").textContent = main;
      $(".what span").textContent = under;
    };
    if (!first) text("Basura", this._events ? "Nada estos días" : this._binsFailed ? "Sin datos" : "Cargando…", "");
    else {
      const index = keys.indexOf(first.day);
      const late = !first.allDay && Number(this._format(first.start, { hour: "2-digit", hourCycle: "h23" }).replace(/\D/g, "")) >= 20;
      const when = active ? "Toca sacar ahora" : index === 0 ? (late ? "Esta noche" : "Hoy") : index === 1 ? "Mañana" : this._format(days[index], { weekday: "long", timeZone: "UTC" });
      const minutes = Math.ceil((first.start - now) / 60000);
      const wait = index === 0 && minutes > 0 ? ` · faltan ${minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`}` : "";
      text(when[0].toUpperCase() + when.slice(1), kinds.map((k, i) => (i ? k.toLowerCase() : k)).join(" y "), first.allDay ? "" : active ? `Hasta las ${hour(first.end)}` : `De ${hour(first.start)} a ${hour(first.end)}${wait}`);
    }

    $(".week").hidden = !this._events?.length;
    $(".week").replaceChildren(...days.slice(0, 7).map((day, i) => {
      const cell = this._make("div", i ? "day" : "day current");
      const marks = this._make("div", "marks");
      const today = [...new Set((this._events ?? []).filter((e) => e.day === keys[i]).flatMap((e) => e.kinds))];
      marks.append(...today.slice(0, 3).map((kind) => {
        const dot = this._make("i");
        dot.style.setProperty("--c", this._color(kind));
        return dot;
      }));
      cell.append(this._make("span", "", this._format(day, { weekday: "short", timeZone: "UTC" }).replace(".", "")), this._make("b", "", String(day.getUTCDate())), marks);
      cell.setAttribute("aria-label", `${this._format(day, { weekday: "long", day: "numeric", timeZone: "UTC" })}: ${today.join(" y ") || "nada"}`);
      cell.setAttribute("role", "img");
      return cell;
    }));
  }

  _renderPeople() {
    const box = this.shadowRoot.querySelector(".people");
    const people = this._config.people.map((p) => {
      const stateObj = this._hass.states[p.entity];
      const state = stateObj?.state;
      const picture = stateObj?.attributes?.entity_picture;
      return {
        id: p.entity, name: (p.name || stateObj?.attributes?.friendly_name || p.entity).trim(), home: state === "home",
        place: !stateObj || ["unavailable", "unknown"].includes(state) ? "Sin datos" : state === "home" ? "En casa" : state === "not_home" ? "Fuera" : state,
        picture: picture ? this._hass.hassUrl?.(picture) ?? picture : "",
      };
    });
    box.hidden = !people.length;
    const signature = JSON.stringify(people);
    if (signature === this._peopleDrawn) return;
    this._peopleDrawn = signature;
    box.replaceChildren(...people.map((p) => {
      const el = this._make("button", p.home ? "person home" : "person");
      const face = this._make("span", "face", p.picture ? "" : [...p.name][0]?.toUpperCase());
      if (p.picture) face.style.backgroundImage = `url(${JSON.stringify(p.picture)})`;
      const text = this._make("div");
      text.append(this._make("b", "", p.name), this._make("small", "", p.place));
      el.append(face, text);
      el.addEventListener("click", () => this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: p.id } })));
      return el;
    }));
  }

  _renderList() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const id = this._config.list;
    $(".list").hidden = !id;
    if (!id) return;
    const stateObj = this._hass.states[id];
    const works = Boolean(stateObj) && stateObj.state !== "unavailable";
    const items = works ? this._items ?? [] : [];
    const open = items.filter((i) => i.status !== "completed");
    const done = items.filter((i) => i.status === "completed");
    $(".bar b").textContent = this._config.list_name || stateObj?.attributes?.friendly_name || "Lista";
    $(".bar span").textContent = !works ? "Sin conexión" : !this._items ? "Cargando…" : open.length === 1 ? "1 pendiente" : open.length ? `${open.length} pendientes` : "Todo hecho";
    $("form").hidden = !works;

    const sorted = [...open, ...done];
    const max = this._config.max_items;
    const shown = this._all ? sorted : sorted.slice(0, max);
    $(".more").hidden = sorted.length <= max;
    $(".more").textContent = this._all ? "Ver menos" : `Ver ${sorted.length - max} más`;
    $(".clean").hidden = !done.length;
    $(".links").hidden = $(".more").hidden && $(".clean").hidden;
    const signature = JSON.stringify(shown.map((i) => [i.uid, i.summary, i.status]));
    if (signature === this._listDrawn) return;
    this._listDrawn = signature;
    $(".items").replaceChildren(...shown.map((i) => {
      const el = this._make("button", i.status === "completed" ? "item done" : "item");
      el.dataset.uid = i.uid;
      el.setAttribute("aria-pressed", String(i.status === "completed"));
      const tick = this._make("span", "tick");
      tick.innerHTML = plainIcon(DAY_ICONS.check);
      el.append(tick, this._make("span", "", i.summary));
      return el;
    }));
  }
}

if (!customElements.get("dia-card")) {
  customElements.define("dia-card", DiaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "dia-card",
    name: "Día a día",
    description: "Qué basura toca, la lista de la compra y quién está en casa.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`dia-card ${VERSION}`);
}

/* ---------------------------------------------------------------- alarma-card */

const ALARM_WAIT_MS = 8000;
const ALARM_CONFIRM_MS = 4000;
const ALARM_LOG_MS = 5 * 60000;
const ALARM_ICONS = {
  shield: '<path d="M12 3.200 19 6v5.500c0 4.300-2.900 7.600-7 9.300-4.100-1.700-7-5-7-9.300V6z"/>',
  safe: '<path d="M12 3.200 19 6v5.500c0 4.300-2.900 7.600-7 9.300-4.100-1.700-7-5-7-9.300V6z"/><path d="m8.800 12 2.300 2.300 4.200-4.600"/>',
  alert: '<path d="M12 3.200 19 6v5.500c0 4.300-2.900 7.600-7 9.300-4.100-1.700-7-5-7-9.300V6z"/><path d="M12 8v4.500M12 15.500v.1"/>',
  door: '<path d="M6.500 20.500v-17h11v17M4 20.500h16M14 12v.1"/>',
  motion: '<circle cx="12" cy="12" r="2"/><path d="M8 8a5.700 5.700 0 0 0 0 8M16 8a5.700 5.700 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  lock: '<rect x="5.500" y="11" width="13" height="9" rx="2"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',
  back: '<path d="M9 6h11v12H9l-6-6zM12.500 9.500l5 5M17.500 9.500l-5 5"/>',
};
const ALARM_STATES = {
  disarmed: ["Desactivada", "off"], armed_away: ["Activada · fuera", "armed"], armed_home: ["Activada · en casa", "armed"], armed_night: ["Activada · noche", "armed"],
  armed_vacation: ["Activada · vacaciones", "armed"], armed_custom_bypass: ["Activada · a medida", "armed"],
  arming: ["Activándose", "wait"], disarming: ["Desactivándose", "wait"], pending: ["Desactívala", "wait"], triggered: ["¡Ha saltado!", "alert"],
};
// Bit de supported_features, acción de Home Assistant, texto y dibujo.
const ALARM_MODES = [
  [2, "away", "Fuera", ALARM_ICONS.lock], [1, "home", "En casa", ENERGY_ICONS.home],
  [4, "night", "Noche", '<path d="M19.500 14A8 8 0 0 1 10 4.500a8 8 0 1 0 9.500 9.500z"/>'],
  [32, "vacation", "Vacaciones", ICONS.sun],
];
const OPENINGS = ["door", "window", "opening", "garage_door"];
const MOVEMENTS = ["motion", "occupancy", "presence", "moving", "vibration", "sound"];

const ALARM_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --ok: #34d399; --warn: #fbbf24; --bad: #f87171; --blue: #38bdf8; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  button:disabled { cursor: not-allowed; opacity: .4; }
  svg { display: block; }
  .root { height: 100%; box-sizing: border-box; align-content: start; padding: 16px; border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent);
    background: var(--bg); display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; --tone: #94a3b8; }
  .root.armed { --tone: var(--ok); } .root.wait { --tone: var(--warn); } .root.alert { --tone: var(--bad); }
  .root.alert { box-shadow: inset 0 0 0 2px var(--bad); }
  .hero { display: flex; align-items: center; gap: 15px; width: 100%; }
  .badge { position: relative; flex: none; display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; color: var(--tone); background: color-mix(in srgb, var(--tone) 16%, transparent); transition: color .4s, background .4s; }
  .badge svg { width: 36px; height: 36px; }
  .badge::after { content: ""; position: absolute; inset: 0; border-radius: 50%; border: 2px solid var(--tone); opacity: 0; }
  .armed .badge::after { animation: ring 4s ease-out infinite; }
  .wait .badge::after { animation: ring 1.500s ease-out infinite; }
  .alert .badge::after { animation: ring .9s ease-out infinite; }
  .alert .badge { background: var(--bad); color: #fff; }
  @keyframes ring { 0% { opacity: .7; transform: scale(1); } 70%, 100% { opacity: 0; transform: scale(1.220); } }
  .texts { min-width: 0; flex: 1; }
  .texts small, .texts b, .texts span { display: block; }
  .texts small { font-size: 13px; color: var(--muted); }
  .texts b { font-size: 21px; line-height: 1.200; overflow-wrap: anywhere; }
  .armed .texts b, .wait .texts b, .alert .texts b { color: var(--tone); }
  .texts span { font-size: 13px; color: var(--muted); }
  .count { flex: none; font-size: 30px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--tone); }
  .notice { padding: 10px 13px; border-radius: 12px; font-weight: 600; overflow-wrap: anywhere; color: var(--warn); background: color-mix(in srgb, var(--warn) 13%, transparent); }
  .notice.bad { color: var(--bad); background: color-mix(in srgb, var(--bad) 14%, transparent); }
  .modes { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; }
  .modes button, .key { display: flex; align-items: center; justify-content: center; gap: 8px; min-width: 0; padding: 11px 8px; border-radius: 13px; background: color-mix(in srgb, var(--ink) 10%, transparent); font-weight: 600; transition: background .2s; }
  .modes button svg { width: 20px; height: 20px; }
  .modes button:not(:disabled):active, .key:active { background: color-mix(in srgb, var(--ink) 20%, transparent); }
  .modes .sure { background: var(--warn); color: #17222f; }

  .pad { display: grid; gap: 8px; padding: 13px; border-radius: 15px; background: var(--panel); }
  .pad p { display: flex; justify-content: space-between; gap: 10px; margin: 0; font-weight: 600; }
  .pad p button { color: var(--blue); font-weight: 600; }
  .code { min-height: 26px; text-align: center; font-size: 22px; line-height: 26px; letter-spacing: 7px; }
  .keys { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .key { font-size: 18px; } .key svg { width: 22px; height: 22px; }
  .key.go { background: var(--blue); color: #10202f; font-size: 15px; }
  input { font: inherit; font-size: 16px; color: inherit; box-sizing: border-box; width: 100%; height: 42px; padding: 0 13px; border: 0; border-radius: 12px; background: color-mix(in srgb, var(--ink) 10%, transparent); }

  .panel { padding: 4px 13px; border-radius: 15px; background: var(--panel); }
  .row { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; padding: 9px 0; }
  .row + .row { border-top: 1px solid color-mix(in srgb, var(--ink) 7%, transparent); }
  .row svg { width: 21px; height: 21px; color: #94a3b8; }
  .row b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row span { font-size: 13px; color: var(--muted); }
  .row.on svg, .row.on span { color: var(--warn); } .row.on span { font-weight: 600; }
  .row.gone { opacity: .55; }
  h3 { margin: 0; font-size: 13px; font-weight: 400; color: var(--muted); }
  .label { margin-bottom: -5px; }
  .log { display: grid; gap: 8px; }
  .log div div { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 10px; padding: 3px 0; }
  .log time { color: var(--muted); font-variant-numeric: tabular-nums; }
  .log span { overflow-wrap: anywhere; } .log .bad { color: var(--bad); font-weight: 600; }
  [hidden] { display: none !important; }
${PLAIN_STYLE}
  @container (max-width: 335px) { .root { padding: 14px; } .badge { width: 54px; height: 54px; } .badge svg { width: 30px; height: 30px; } .texts b { font-size: 18px; } .hero { gap: 11px; } }
  @media (prefers-reduced-motion: reduce) { .badge::after { animation: none !important; } }
`;

const ALARM_TEMPLATE = `
  <style>${ALARM_STYLE}</style>
  <ha-card>
    <div class="root">
      <button class="hero"><div class="badge"></div><div class="texts"><small></small><b></b><span></span></div><div class="count" hidden></div></button>
      <div class="notice failed bad" role="alert" hidden></div>
      <div class="notice watch" hidden></div>
      <h3 class="label">Activar</h3>
      <div class="modes"></div>
      <form class="pad" hidden>
        <p><span></span><button type="button" class="cancel">Cancelar</button></p>
        <div class="code" aria-live="off"></div>
        <input type="password" autocomplete="off" aria-label="Código" hidden>
        <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="key" data-key="${n}">${n}</button>`).join("")}
          <button type="button" class="key" data-key="back" aria-label="Borrar">${plainIcon(ALARM_ICONS.back)}</button><button type="button" class="key" data-key="0">0</button><button class="key go">Aceptar</button></div>
      </form>
      <div class="panel sensors" hidden></div>
      <div class="log" hidden><h3>Últimas 24 horas</h3><div></div></div>
    </div>
  </ha-card>
`;

class AlarmaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = ALARM_TEMPLATE;
    this._code = "";
    this._log = null;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $(".hero").addEventListener("click", () => this._info(this._config?.entity));
    $(".modes").addEventListener("click", (ev) => this._press(ev.target.closest("button")));
    $(".sensors").addEventListener("click", (ev) => this._info(ev.target.closest(".row")?.dataset.entity));
    $(".cancel").addEventListener("click", () => this._closePad());
    $(".keys").addEventListener("click", (ev) => {
      const key = ev.target.closest("[data-key]")?.dataset.key;
      if (!key) return;
      this._code = key === "back" ? this._code.slice(0, -1) : (this._code + key).slice(0, 12);
      this._renderCode();
    });
    $("input").addEventListener("keydown", (ev) => ev.stopPropagation());
    $("form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const code = this._ask?.text ? $("input").value : this._code;
      if (!code || !this._ask) return;
      const { service } = this._ask;
      this._closePad();
      this._send(service, code);
    });
  }

  setConfig(config) {
    if (!String(config?.entity ?? "").startsWith("alarm_control_panel.")) throw new Error("Indica en entity una alarma (alarm_control_panel.)");
    const list = (key) => (config[key] ?? []).map((s) => (typeof s === "string" ? { entity: s } : s));
    const sensors = list("sensors");
    const events = list("events");
    if ([...sensors, ...events].some((s) => !/^(binary_sensor|lock|cover)\./.test(s?.entity ?? ""))) throw new Error("Cada elemento de sensors y events necesita una entidad binary_sensor, lock o cover");
    this._config = { name: "Alarma", log: true, ...config, sensors, events };
    applyTheme(this, this._config);
    this._log = null;
    this._logStamp = "";
    this._closePad();
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._update(), 1000);
    this._update();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._sureTimer);
    clearTimeout(this._failTimer);
    clearTimeout(this._checkTimer);
    this._closePad();
  }

  getCardSize() { return 4 + (this._config?.sensors.length ?? 0) + (this._config?.log ? 3 : 0); }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const states = hass?.states ?? {};
    const ids = Object.keys(states);
    return {
      entity: ids.find((id) => id.startsWith("alarm_control_panel.") && states[id].state !== "unavailable") ?? "alarm_control_panel.ejemplo",
      sensors: ids.filter((id) => id.startsWith("binary_sensor.") && OPENINGS.includes(states[id].attributes?.device_class) && states[id].state !== "unavailable").slice(0, 6).map((entity) => ({ entity })),
    };
  }

  static getConfigForm() {
    const labels = { theme_colors: "Colores del panel", entity: "Alarma", name: "Nombre", sensors: "Puertas y sensores a la vista", events: "Solo para las últimas 24 horas (cámaras…)", log: "Mostrar las últimas 24 horas" };
    const list = { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
      entity: { label: "Sensor", required: true, selector: { entity: { filter: { domain: ["binary_sensor", "lock", "cover"] } } } }, name: { label: "Nombre", selector: { text: {} } },
    } } };
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { filter: { domain: "alarm_control_panel" } } } },
        { name: "name", selector: { text: {} } }, { name: "sensors", selector: list }, { name: "events", selector: list }, { name: "log", selector: { boolean: {} } },
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- lectura ---- */

  _info(entityId) {
    if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
  }

  _alarm() {
    const stateObj = this._hass.states[this._config.entity];
    const works = Boolean(stateObj) && !["unavailable", "unknown"].includes(stateObj.state);
    const [text, tone] = works ? ALARM_STATES[stateObj.state] ?? [stateObj.state, "off"] : ["Sin conexión", "off"];
    return { works, text, tone, state: stateObj?.state, attr: stateObj?.attributes ?? {}, since: Date.parse(stateObj?.last_changed) };
  }

  _nameOf(id) {
    return [...this._config.sensors, ...this._config.events].find((s) => s.entity === id)?.name || this._hass.states[id]?.attributes?.friendly_name || id.split(".")[1].replace(/_/g, " ");
  }

  // Qué dice cada sensor según lo que es: [dibujo, texto con aviso, texto sin aviso].
  _words(id) {
    const kind = this._hass.states[id]?.attributes?.device_class;
    if (id.startsWith("lock.") || kind === "lock") return [ALARM_ICONS.lock, "Sin cerrar", "Cerrada"];
    if (id.startsWith("cover.") || OPENINGS.includes(kind)) return [ALARM_ICONS.door, "Abierta", "Cerrada"];
    if (MOVEMENTS.includes(kind)) return [ALARM_ICONS.motion, "Movimiento", "Sin movimiento"];
    return [ALARM_ICONS.alert, "Aviso", "Correcto"];
  }

  _on(id, state) {
    if (id.startsWith("lock.")) return state !== "locked";
    if (id.startsWith("cover.")) return state !== "closed";
    return state === "on";
  }

  async _loadLog() {
    if (!this._config.log || !this.isConnected || !this._hass.callWS) return;
    const ids = [...new Set([this._config.entity, ...this._config.sensors.map((s) => s.entity), ...this._config.events.map((s) => s.entity)])];
    const stamp = ids.map((id) => this._hass.states[id]?.last_changed).join("|");
    const age = Date.now() - (this._logAt || 0);
    if (this._loading || (stamp === this._logStamp ? age < ALARM_LOG_MS : age < 3000)) return;
    this._logStamp = stamp;
    this._logAt = Date.now();
    this._loading = true;
    const config = this._config;
    try {
      const start = Date.now() - DAY_MS;
      const history = await this._hass.callWS({
        type: "history/history_during_period", start_time: new Date(start).toISOString(), entity_ids: ids,
        minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      if (config === this._config) this._log = ids.flatMap((id) => this._read(id, history?.[id] ?? [], start)).sort((a, b) => b.at - a.at).slice(0, 5);
    } catch {
      if (config === this._config) this._log ??= [];
    }
    this._loading = false;
    this._renderLog();
  }

  _read(id, rows, start) {
    const events = [];
    let before;
    let last = 0;
    for (const row of rows) {
      const known = !["unavailable", "unknown"].includes(row.s);
      const at = (row.lc ?? row.lu) * 1000;
      // Volver de «sin conexión» no es abrir una puerta.
      if (known && before !== undefined && row.s !== before && at >= start) {
        if (id === this._config.entity) {
          const [text, tone] = ALARM_STATES[row.s] ?? [];
          if (tone && tone !== "wait") events.push({ at, bad: tone === "alert", text: tone === "alert" ? "Ha saltado la alarma" : `Alarma ${text[0].toLowerCase()}${text.slice(1)}` });
        } else {
          const [drawing, on, off] = this._words(id);
          const active = this._on(id, row.s);
          const moving = drawing === ALARM_ICONS.motion;
          if ((active || !moving) && !(moving && at - last < 120000)) {
            events.push({ at, text: `${this._nameOf(id)}${moving ? "" : ` · ${(active ? on : off).toLowerCase()}`}` });
            last = at;
          }
        }
      }
      if (known) before = row.s;
      else before = undefined;
    }
    return events;
  }

  /* ---- acciones ---- */

  _press(button) {
    if (!button || button.disabled || !this._hass) return;
    const service = button.dataset.service;
    const { attr } = this._alarm();
    const off = service === "alarm_disarm";
    if (attr.code_format && (off || attr.code_arm_required !== false)) {
      this._code = "";
      this._ask = { service, text: attr.code_format !== "number", label: off ? "Código para desactivar" : "Código para activar" };
      this._render();
      if (this._ask.text) this.shadowRoot.querySelector("input").focus();
      return;
    }
    // Sin código, desactivar pide un segundo toque.
    if (off && !this._sure) {
      this._sure = true;
      clearTimeout(this._sureTimer);
      this._sureTimer = setTimeout(() => { this._sure = false; this._render(); }, ALARM_CONFIRM_MS);
      this._render();
      return;
    }
    this._send(service);
  }

  _closePad() {
    this._ask = null;
    this._code = "";
    this.shadowRoot.querySelector("input").value = "";
    if (this._hass && this._config) this._render();
  }

  async _send(service, code) {
    const before = this._alarm().state;
    this._sure = false;
    this._busy = true;
    this._fail("");
    this._render();
    const done = (message) => {
      clearTimeout(this._checkTimer);
      this._busy = false;
      if (message) this._fail(message);
      this._render();
    };
    // Home Assistant puede aceptar la orden y la alarma no hacer nada: se comprueba.
    clearTimeout(this._checkTimer);
    this._checkTimer = setTimeout(() => {
      done(this._alarm().state !== before ? "" : code ? "La alarma no ha cambiado. Revisa el código y los sensores" : "La alarma no ha cambiado. Revisa los sensores");
    }, ALARM_WAIT_MS);
    this._doneOnChange = () => { if (this._alarm().state !== before) { this._doneOnChange = null; done(""); } };
    try {
      await this._hass.callService("alarm_control_panel", service, { entity_id: this._config.entity, ...(code && { code }) });
    } catch {
      this._doneOnChange = null;
      done(code ? "No se ha podido. Revisa el código" : "No se ha podido hacer el cambio");
    }
  }

  _fail(message) {
    const el = this.shadowRoot.querySelector(".failed");
    el.textContent = message;
    el.hidden = !message;
    clearTimeout(this._failTimer);
    if (message) this._failTimer = setTimeout(() => { el.hidden = true; }, 10000);
  }

  /* ---- pintado ---- */

  _update() {
    if (!this._config || !this._hass) return;
    this._doneOnChange?.();
    this._loadLog();
    this._render();
  }

  _make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  _clock(ms) {
    const format = (options) => new Intl.DateTimeFormat(this._hass.locale?.language || "es", { timeZone: this._hass.config?.time_zone, ...options }).format(ms);
    const day = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: this._hass.config?.time_zone }).format(t);
    return `${day(ms) === day(Date.now()) ? "" : "ayer "}${format({ hour: "2-digit", minute: "2-digit" })}`;
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const alarm = this._alarm();
    const open = Object.entries(alarm.attr.open_sensors ?? {});
    const lost = open.filter(([, state]) => ["unavailable", "unknown"].includes(state)).map(([id]) => this._nameOf(id));
    const opened = open.filter(([, state]) => !["unavailable", "unknown"].includes(state)).map(([id]) => this._nameOf(id));

    $(".root").className = `root ${alarm.tone}`;
    if (this._drawn !== alarm.tone) {
      this._drawn = alarm.tone;
      $(".badge").innerHTML = plainIcon(ALARM_ICONS[alarm.tone === "armed" ? "safe" : alarm.tone === "off" ? "shield" : "alert"]);
    }
    $(".texts small").textContent = this._config.name;
    $(".texts b").textContent = alarm.text;
    const left = alarm.tone === "wait" && alarm.attr.delay > 0 ? Math.ceil((alarm.since + alarm.attr.delay * 1000 - Date.now()) / 1000) : 0;
    $(".count").hidden = !(left > 0);
    $(".count").textContent = String(clamp(left, 0, 999));
    $(".texts span").textContent = !alarm.works ? "No se sabe si está puesta"
      : alarm.state === "triggered" ? (opened.length ? `Por: ${opened.join(", ")}` : "Revisa la casa")
      : alarm.state === "arming" ? "Sal y cierra la puerta" : alarm.state === "pending" ? "Se ha detectado una entrada"
      : opened.length ? `Abierto ahora: ${opened.join(", ")}` : "";

    $(".watch").hidden = !lost.length || !alarm.works;
    $(".watch").textContent = `La alarma no puede vigilar: ${lost.join(", ")} (sin conexión)`;

    this._renderModes(alarm);
    $(".pad").hidden = !this._ask;
    $(".modes").hidden = Boolean(this._ask) || !alarm.works;
    $(".label").hidden = Boolean(this._ask) || alarm.state !== "disarmed";
    if (this._ask) {
      $(".pad p span").textContent = this._ask.label;
      $("input").hidden = !this._ask.text;
      $(".code").hidden = this._ask.text;
      for (const key of this.shadowRoot.querySelectorAll("[data-key]")) key.hidden = this._ask.text;
      this._renderCode();
    }
    this._renderSensors();
    this._renderLog();
  }

  _renderCode() {
    this.shadowRoot.querySelector(".code").textContent = "•".repeat(this._code.length);
  }

  _renderModes(alarm) {
    const buttons = alarm.state === "disarmed"
      ? ALARM_MODES.filter(([bit]) => (alarm.attr.supported_features ?? 3) & bit).map(([, mode, text, drawing]) => [`alarm_arm_${mode}`, text, drawing, ""])
      : [["alarm_disarm", this._sure ? "Toca otra vez para desactivar" : "Desactivar", CLIMATE_ICONS.off, this._sure ? "sure" : ""]];
    const signature = JSON.stringify([buttons.map((b) => [b[0], b[1]]), Boolean(this._busy)]);
    if (signature === this._modesDrawn) return;
    this._modesDrawn = signature;
    this.shadowRoot.querySelector(".modes").replaceChildren(...buttons.map(([service, text, drawing, className]) => {
      const el = this._make("button", className);
      el.dataset.service = service;
      el.disabled = Boolean(this._busy);
      el.innerHTML = plainIcon(drawing);
      el.append(this._make("span", "", text));
      return el;
    }));
  }

  _renderSensors() {
    const box = this.shadowRoot.querySelector(".sensors");
    const rows = this._config.sensors.map(({ entity }) => {
      const state = this._hass.states[entity]?.state;
      const works = state !== undefined && !["unavailable", "unknown"].includes(state);
      const [drawing, on, off] = this._words(entity);
      const active = works && this._on(entity, state);
      return { entity, name: this._nameOf(entity), drawing, active, works, text: !works ? "Sin conexión" : active ? on : off };
    });
    box.hidden = !rows.length;
    const signature = JSON.stringify(rows);
    if (signature === this._sensorsDrawn) return;
    this._sensorsDrawn = signature;
    box.replaceChildren(...rows.map((r) => {
      const el = this._make("button", `row${r.active ? " on" : ""}${r.works ? "" : " gone"}`);
      el.dataset.entity = r.entity;
      el.innerHTML = plainIcon(r.drawing);
      el.append(this._make("b", "", r.name), this._make("span", "", r.text));
      return el;
    }));
  }

  _renderLog() {
    const box = this.shadowRoot.querySelector(".log");
    box.hidden = !this._config.log || !this._log;
    if (box.hidden) return;
    const rows = this._log.map((e) => [this._clock(e.at), e.text, e.bad]);
    const signature = JSON.stringify(rows);
    if (signature === this._logDrawn) return;
    this._logDrawn = signature;
    box.querySelector("div").replaceChildren(...(rows.length ? rows.map(([time, text, bad]) => {
      const el = this._make("div");
      el.append(this._make("time", "", time), this._make("span", bad ? "bad" : "", text));
      return el;
    }) : [this._make("span", "", "Sin novedades")]));
  }
}

if (!customElements.get("alarma-card")) {
  customElements.define("alarma-card", AlarmaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "alarma-card",
    name: "Alarma",
    description: "Estado de la alarma, activarla y desactivarla, puertas y sensores, y las últimas 24 horas.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`alarma-card ${VERSION}`);
}

/* ----------------------------------------------------------------- salud-card */

const HEALTH_EVERY_MS = 5000;
const HEALTH_HISTORY_MS = 30 * 60000;
const HEALTH_SHOWN = 5;
const HEALTH_DOWN_SHARE = 0.8;
const HEALTH_SKIP = ["update", "button", "scene", "event", "automation", "script", "tts", "stt", "conversation", "person", "zone", "notify"];
const HEALTH_ICONS = {
  offline: '<path d="M4 4l16 16M8.500 15.500a5 5 0 0 1 6-.700M5.500 12.300a9.500 9.500 0 0 1 4.500-2.500M14.500 9.900a9.500 9.500 0 0 1 4 2.400M2.800 9A13.500 13.500 0 0 1 7 6.300M11 5.300A13.500 13.500 0 0 1 21.200 9M12 18.500v.1"/>',
  battery: '<rect x="3.500" y="8" width="15" height="8.500" rx="2"/><path d="M21 11v2.500M6.500 11v2.500"/>',
  frozen: '<circle cx="12" cy="12" r="8.500"/><path d="M10 9v6M14 9v6"/>',
  broken: '<path d="M12 4.500 21 19.500H3zM12 10.500v4M12 17v.1"/>',
  update: '<path d="M12 4v11M7.500 10.800 12 15.300l4.500-4.500M5 19.500h14"/>',
};
const HEALTH_LABELS = { offline: "Caídos", frozen: "Parados", battery: "Pilas", broken: "Rutinas", update: "Actualizar" };
const HEALTH_NAMES = {
  tuya: "Tuya", sonoff: "Sonoff", securitas: "Securitas Direct", esphome: "ESPHome", cast: "Google Cast", webostv: "LG webOS", xiaomi_miot: "Xiaomi Miot", nut: "SAI (NUT)", scrape: "Datos de páginas web",
  template: "Cálculos (plantillas)", group: "Grupos", mqtt: "MQTT", zha: "Zigbee (ZHA)", hue: "Philips Hue", mobile_app: "Móviles", counter: "Contadores", history_stats: "Estadísticas", sonos: "Sonos",
};

const HEALTH_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --ok: #34d399; --warn: #fbbf24; --blue: #38bdf8; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  svg { display: block; }
  .root { height: 100%; box-sizing: border-box; align-content: start; padding: 16px; border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent);
    background: var(--bg); display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; --tone: var(--ok); }
  .root.warn { --tone: var(--warn); }
  .head { display: grid; grid-template-columns: minmax(0, 1fr) 116px; align-items: center; gap: 12px; }
  .head small, .head b, .head span { display: block; }
  .head small, .head span { font-size: 13px; color: var(--muted); }
  .head b { font-size: 21px; line-height: 1.200; }
  .beat { width: 100%; height: 46px; overflow: visible; }
  .beat path { fill: none; stroke: var(--tone); stroke-width: 2.500; stroke-linecap: round; stroke-linejoin: round; }
  .beat .base { opacity: .22; }
  .beat .run { stroke-dasharray: 46 260; animation: beat 2.800s linear infinite; }
  @keyframes beat { from { stroke-dashoffset: 46; } to { stroke-dashoffset: -260; } }

  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(62px, 1fr)); gap: 7px; }
  .tile { display: grid; justify-items: center; gap: 3px; min-width: 0; padding: 10px 2px; border-radius: 14px; background: var(--panel); color: var(--muted); font-size: 12px; text-align: center; transition: background .25s; }
  .tile svg { width: 20px; height: 20px; }
  .tile b { font-size: 21px; line-height: 1.100; color: #cbd5e1; font-variant-numeric: tabular-nums; }
  .tile.some svg, .tile.some b { color: var(--warn); }
  .tile.update.some svg, .tile.update.some b { color: var(--blue); }
  .tile[aria-pressed="true"] { background: color-mix(in srgb, var(--ink) 14%, transparent); color: var(--text); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 18%, transparent); }

  .list { padding: 4px 13px; border-radius: 15px; background: var(--panel); }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 1px 10px; width: 100%; padding: 9px 0; }
  .line + .line { border-top: 1px solid color-mix(in srgb, var(--ink) 7%, transparent); }
  .row b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row span { font-size: 13px; color: var(--muted); }
  .row .strong { font-weight: 600; color: var(--warn); }
  .row em { grid-column: 1 / -1; font-style: normal; font-size: 13px; color: var(--muted); }
  .inner { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 0 11px; }
  .inner button { max-width: 100%; box-sizing: border-box; padding: 5px 11px; border-radius: 99px; background: color-mix(in srgb, var(--ink) 9%, transparent); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .more { padding: 9px 0; width: 100%; font-size: 13px; font-weight: 600; color: var(--blue); border-top: 1px solid color-mix(in srgb, var(--ink) 7%, transparent); }
  .fine { padding: 12px 0; color: var(--muted); }
  [hidden] { display: none !important; }
${PLAIN_STYLE}
  @container (max-width: 335px) { .root { padding: 14px; } .head { grid-template-columns: minmax(0, 1fr) 80px; } .head b { font-size: 18px; } }
  @media (prefers-reduced-motion: reduce) { .beat .run { animation: none; stroke-dasharray: none; } }
`;
const HEALTH_BEAT = "M2 26H34l5-8 6 8h8l5 6 8-26 8 34 6-14h6l5-7 6 7h17";

const HEALTH_TEMPLATE = `
  <style>${HEALTH_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head"><div><small></small><b></b><span></span></div>
        <svg class="beat" viewBox="0 0 116 46" aria-hidden="true"><path class="base" d="${HEALTH_BEAT}"/><path class="run" d="${HEALTH_BEAT}"/></svg></div>
      <div class="tiles"></div>
      <div class="list"></div>
    </div>
  </ha-card>
`;

class SaludCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = HEALTH_TEMPLATE;
    this._open = new Set();
    this._frozen = null;
    this.shadowRoot.querySelector(".tiles").addEventListener("click", (ev) => {
      const kind = ev.target.closest("button")?.dataset.kind;
      if (!kind) return;
      this._chosen = kind;
      this._all = false;
      this._render();
    });
    this.shadowRoot.querySelector(".list").addEventListener("click", (ev) => {
      const button = ev.target.closest("button");
      if (!button) return;
      if (button.classList.contains("more")) this._all = !this._all;
      else if (button.dataset.group) this._open.has(button.dataset.group) ? this._open.delete(button.dataset.group) : this._open.add(button.dataset.group);
      else {
        this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: button.dataset.entity } }));
        return;
      }
      this._render();
    });
  }

  setConfig(config) {
    const watch = (config?.watch ?? []).map((w) => (typeof w === "string" ? { entity: w } : w)).map((w) => ({ ...w, hours: Number(w?.hours ?? 24) }));
    if (watch.some((w) => !String(w.entity ?? "").includes("."))) throw new Error("Cada elemento de watch necesita entity");
    if (watch.some((w) => !(w.hours > 0 && w.hours <= 240))) throw new Error("hours tiene que estar entre 1 y 240");
    const low = Number(config?.battery ?? 20);
    if (!Number.isFinite(low)) throw new Error("battery tiene que ser un número");
    const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);
    this._config = { name: "Salud de la casa", phones: false, updates: true, ...config, watch, battery: low, ignore: list(config?.ignore), ignore_integrations: list(config?.ignore_integrations) };
    applyTheme(this, this._config);
    this._frozen = null;
    this._watchAt = 0;
    this._update(true);
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._update(true), 60000);
    this._update(true);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._later);
    this._later = null;
  }

  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
  static getStubConfig() { return {}; }

  static getConfigForm() {
    const labels = {
      theme_colors: "Colores del panel", name: "Nombre", battery: "Avisar con la pila por debajo de (%)", watch: "Sensores que deberían cambiar", ignore: "No contar estos aparatos",
      ignore_integrations: "No contar estos servicios (por ejemplo: cast)", phones: "Contar también la batería de los móviles", updates: "Mostrar las actualizaciones",
    };
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "watch", selector: { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
          entity: { label: "Sensor", required: true, selector: { entity: {} } }, name: { label: "Nombre", selector: { text: {} } },
          hours: { label: "Horas sin cambiar para avisar (24)", selector: { number: { min: 1, max: 240, mode: "box" } } },
        } } } },
        { name: "battery", selector: { number: { min: 0, max: 100, step: 1, mode: "box" } } },
        { name: "ignore", selector: { entity: { multiple: true } } },
        { name: "ignore_integrations", selector: { text: { multiple: true } } },
        { name: "phones", selector: { boolean: {} } }, { name: "updates", selector: { boolean: {} } },
        THEME_FIELD,
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- análisis ---- */

  // Home Assistant avisa de cada cambio de la casa: basta con repasarla cada pocos segundos.
  _update(now) {
    if (!this._config || !this._hass) return;
    const wait = HEALTH_EVERY_MS - (Date.now() - (this._doneAt || 0));
    if (!now && this._found && wait > 0) {
      if (this.isConnected) this._later ??= setTimeout(() => { this._later = null; this._update(true); }, wait);
      return;
    }
    this._doneAt = Date.now();
    this._found = this._analyse();
    this._loadWatch();
    this._render();
  }

  _nameOf(id) { return this._hass.states[id]?.attributes?.friendly_name?.trim() || id.split(".")[1].replace(/_/g, " "); }

  _deviceName(id) {
    const device = this._hass.devices?.[id];
    return (device?.name_by_user || device?.name || "").trim();
  }

  _service(platform) {
    if (!platform) return "Otros";
    if (HEALTH_NAMES[platform]) return HEALTH_NAMES[platform];
    const text = platform.replace(/_/g, " ");
    return text[0].toUpperCase() + text.slice(1);
  }

  _analyse() {
    const { states } = this._hass;
    const registry = this._hass.entities ?? {};
    const ignored = new Set(this._config.ignore);
    for (const id of this._config.ignore) if (registry[id]?.device_id) ignored.add(registry[id].device_id);
    const skip = (id) => ignored.has(id) || ignored.has(registry[id]?.device_id) || this._config.ignore_integrations.includes(registry[id]?.platform) || registry[id]?.hidden;

    const things = new Map();
    const battery = [];
    const broken = [];
    const update = [];
    for (const [id, { state, attributes = {} }] of Object.entries(states)) {
      if (skip(id)) continue;
      const domain = id.split(".")[0];
      const entry = registry[id];
      if (domain === "update") {
        if (state === "on" && this._config.updates) update.push({ entity: id, name: attributes.title || this._nameOf(id), text: attributes.latest_version ? String(attributes.latest_version) : "" });
        continue;
      }
      if (["automation", "script"].includes(domain) && state === "unavailable") broken.push({ entity: id, name: this._nameOf(id), text: "No carga" });
      if (attributes.device_class === "battery" && (this._config.phones || entry?.platform !== "mobile_app")) {
        const level = domain === "sensor" && state !== "" ? Number(state) : NaN;
        const name = this._deviceName(entry?.device_id) || this._nameOf(id);
        if (level <= this._config.battery) battery.push({ entity: id, name, text: `${Math.round(level)} %`, level });
        else if (domain === "binary_sensor" && state === "on") battery.push({ entity: id, name, text: "Baja", level: 0 });
      }
      if (HEALTH_SKIP.includes(domain)) continue;
      const key = entry?.device_id ?? id;
      const thing = things.get(key) ?? { entity: id, name: this._deviceName(entry?.device_id) || this._nameOf(id), platform: entry?.platform ?? "", total: 0, down: 0 };
      thing.total++;
      if (state === "unavailable") {
        if (!thing.down) thing.entity = id;
        thing.down++;
      }
      things.set(key, thing);
    }

    const groups = new Map();
    for (const thing of things.values()) {
      const group = groups.get(thing.platform) ?? { key: thing.platform || "-", name: this._service(thing.platform), total: 0, items: [] };
      group.total++;
      if (thing.down / thing.total >= HEALTH_DOWN_SHARE) group.items.push(thing);
      groups.set(thing.platform, group);
    }
    const offline = [...groups.values()].filter((g) => g.items.length).sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
    for (const group of offline) group.items.sort((a, b) => a.name.localeCompare(b.name));
    battery.sort((a, b) => a.level - b.level);
    return { offline, battery, broken, update, devices: offline.reduce((n, g) => n + g.items.length, 0), total: things.size };
  }

  async _loadWatch() {
    const { watch } = this._config;
    if (!watch.length || !this.isConnected || !this._hass.callWS || this._loading || Date.now() - (this._watchAt || 0) < HEALTH_HISTORY_MS) return;
    this._watchAt = Date.now();
    this._loading = true;
    const config = this._config;
    const now = Date.now();
    const hours = Math.max(...watch.map((w) => w.hours));
    try {
      const history = await this._hass.callWS({
        type: "history/history_during_period", start_time: new Date(now - hours * HOUR_MS).toISOString(), entity_ids: [...new Set(watch.map((w) => w.entity))],
        minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      if (config === this._config) this._frozen = watch.map((w) => this._stuck(w, history?.[w.entity] ?? [], now, hours)).filter(Boolean);
    } catch {
      this._watchAt = now - HEALTH_HISTORY_MS + 60000;
    }
    this._loading = false;
    this._render();
  }

  // Un corte y vuelta con el mismo dato no cuenta como cambio.
  _stuck(watch, rows, now, hours) {
    const known = rows.filter((r) => !["unavailable", "unknown", ""].includes(r.s));
    const state = this._hass.states[watch.entity]?.state;
    if (!known.length || ["unavailable", "unknown", undefined].includes(state)) return null;
    let since = known[0];
    for (const row of known) if (row.s !== since.s) since = row;
    if (state !== since.s) return null;
    const spent = (now - (since.lc ?? since.lu) * 1000) / HOUR_MS;
    if (spent < watch.hours - 0.1) return null;
    const whole = since === known[0];
    const time = Math.max(1, Math.floor(whole ? Math.min(spent, hours) + 0.1 : spent));
    return { entity: watch.entity, name: watch.name || this._nameOf(watch.entity), text: `${whole ? "Más de " : ""}${time < 48 ? `${time} h` : `${Math.floor(time / 24)} días`}` };
  }

  /* ---- pintado ---- */

  _make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  _render() {
    if (!this._found) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const found = this._found;
    const frozen = this._frozen ?? [];
    const lists = { offline: found.offline, frozen, battery: found.battery, broken: found.broken, update: found.update };
    const counts = { ...Object.fromEntries(Object.entries(lists).map(([kind, list]) => [kind, list.length])), offline: found.devices };
    const issues = found.offline.length + frozen.length + found.battery.length + found.broken.length;

    const kinds = ["offline", ...(this._config.watch.length ? ["frozen"] : []), "battery", ...(counts.broken ? ["broken"] : []), ...(this._config.updates ? ["update"] : [])];
    const kind = kinds.includes(this._chosen) ? this._chosen : kinds.find((k) => counts[k]) ?? "offline";
    const signature = JSON.stringify([this._config.name, lists, found.total, kind, this._all, [...this._open], kinds]);
    if (signature === this._drawn) return;
    this._drawn = signature;

    $(".root").classList.toggle("warn", issues > 0);
    $(".head small").textContent = this._config.name;
    $(".head b").textContent = !issues ? "Todo en orden" : issues === 1 ? "1 cosa que mirar" : `${issues} cosas que mirar`;
    $(".head span").textContent = `${formatNumber(this._hass, found.total - found.devices, 0)} de ${formatNumber(this._hass, found.total, 0)} aparatos responden`;

    $(".tiles").replaceChildren(...kinds.map((k) => {
      const el = this._make("button", `tile ${k}${counts[k] ? " some" : ""}`);
      el.dataset.kind = k;
      el.setAttribute("aria-pressed", String(k === kind));
      el.innerHTML = plainIcon(HEALTH_ICONS[k]);
      el.append(this._make("b", "", String(counts[k])), this._make("span", "", HEALTH_LABELS[k]));
      return el;
    }));

    const list = lists[kind];
    const shown = this._all ? list : list.slice(0, HEALTH_SHOWN);
    const rows = shown.map((item) => (kind === "offline" ? this._groupRow(item) : this._row(item, kind)));
    if (!list.length) rows.push(this._make("div", "fine", { offline: "Todo conectado", frozen: this._frozen ? "Todos los sensores se mueven" : "Mirando el historial…", battery: "Ninguna pila baja", update: "Todo al día" }[kind] ?? ""));
    if (list.length > HEALTH_SHOWN) rows.push(this._make("button", "more", this._all ? "Ver menos" : `Ver ${list.length - HEALTH_SHOWN} más`));
    $(".list").replaceChildren(...rows);
  }

  _row(item, kind) {
    const line = this._make("div", "line");
    const el = this._make("button", "row");
    el.dataset.entity = item.entity;
    el.append(this._make("b", "", item.name), this._make("span", kind === "update" ? "" : "strong", item.text));
    line.append(el);
    return line;
  }

  _groupRow(group) {
    const line = this._make("div", "line");
    const el = this._make("button", "row");
    const only = group.items.length === 1;
    const all = !only && group.items.length === group.total && group.key !== "-" && !["template", "group"].includes(group.key);
    if (only) el.dataset.entity = group.items[0].entity;
    else {
      el.dataset.group = group.key;
      el.setAttribute("aria-expanded", String(this._open.has(group.key)));
    }
    el.append(this._make("b", "", only ? group.items[0].name : group.name), this._make("span", only ? "" : "strong", only ? group.name : `${group.items.length} ${this._open.has(group.key) ? "▴" : "▾"}`));
    if (all) el.append(this._make("em", "", "Han caído todos: mira la cuenta o la red"));
    line.append(el);
    if (!only && this._open.has(group.key)) {
      const inner = this._make("div", "inner");
      inner.append(...group.items.map((item) => {
        const chip = this._make("button", "", item.name);
        chip.dataset.entity = item.entity;
        return chip;
      }));
      line.append(inner);
    }
    return line;
  }
}

if (!customElements.get("salud-card")) {
  customElements.define("salud-card", SaludCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "salud-card",
    name: "Salud de la casa",
    description: "Aparatos sin conexión, sensores parados, pilas bajas y actualizaciones pendientes.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`salud-card ${VERSION}`);
}

/* ------------------------------------------------------------------ wifi-card */

const WIFI_EVERY_MS = 5 * 60000;
const WIFI_QR_MS = 60000;
const WIFI_UP = ["on", "up", "home", "connected", "online"];
const WIFI_DOWN = ["off", "down", "not_home", "disconnected", "offline"];
const WIFI_ICONS = {
  internet: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
  router: '<rect x="3.500" y="13" width="17" height="6.500" rx="2"/><path d="M7.500 16.300v.1M11 16.300v.1M16.500 13V9M13.300 7.200a4.500 4.500 0 0 1 6.400 0M11.300 4.800a7.500 7.500 0 0 1 10.400 0"/>',
  wifi: '<path d="M3 9.500a13 13 0 0 1 18 0M6 13a8.500 8.500 0 0 1 12 0M9 16.300a4.300 4.300 0 0 1 6 0M12 19.300v.1"/>',
  device: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9.500 2.500V5M14.500 2.500V5M9.500 19v2.500M14.500 19v2.500M2.500 9.500H5M2.500 14.500H5M19 9.500h2.500M19 14.500h2.500"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.500v2.500H14zM20 14v.1M20 17v3h-3M14 20v.1"/>',
};

const WIFI_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #1b2a3f; --cloud: #cbd5e1; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --ok: #34d399; --warn: #fbbf24; --blue: #38bdf8; --off: #64748b; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; border-radius: 10px; }
  svg { display: block; }
  .root { height: 100%; box-sizing: border-box; align-content: start; padding: 16px; border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent);
    background: var(--bg); display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .summary { color: var(--muted); }
  .summary.warn { color: var(--warn); font-weight: 600; }

  .path { display: flex; align-items: flex-start; padding: 6px 4px 0; }
  .node { flex: none; width: 82px; text-align: center; --tone: var(--off); }
  .node.up { --tone: var(--blue); } .node.part, .node.down { --tone: var(--warn); }
  .node svg { box-sizing: border-box; width: 54px; height: 54px; margin: 0 auto 6px; padding: 13px; border-radius: 50%; border: 2px solid var(--tone); color: var(--tone);
    background: color-mix(in srgb, var(--tone) 13%, transparent); }
  .node.up svg { box-shadow: 0 0 16px color-mix(in srgb, var(--tone) 35%, transparent); }
  .node b { display: block; font-weight: 700; }
  .node small { display: block; font-size: 12px; color: var(--muted); white-space: nowrap; }
  .link { flex: 1 1 0; min-width: 0; height: 4px; margin: 25px -10px 0; border-radius: 2px; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--ink) 19%, transparent) 0 5px, transparent 5px 11px); }
  .link.up { position: relative; overflow: hidden; background: color-mix(in srgb, var(--blue) 55%, transparent); }
  .link.up::after { content: ""; position: absolute; inset: 0; width: 200%; background: radial-gradient(circle, #fff 0 2px, transparent 2.500px) 0 0 / 26px 4px; animation: hop 1.300s linear infinite; }
  @keyframes hop { from { transform: translateX(-26px); } to { transform: none; } }

  .panel { padding: 11px 13px 5px; border-radius: 14px; background: var(--panel); min-width: 0; }
  .top { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; color: var(--muted); }
  .row { display: grid; grid-template-columns: 22px minmax(0, 1fr) 84px 82px; align-items: center; gap: 10px; width: 100%; padding: 8px 0; --tone: var(--off); }
  .row + .row { border-top: 1px solid color-mix(in srgb, var(--ink) 7%, transparent); }
  .row.up { --tone: var(--ok); } .row.down { --tone: var(--warn); }
  .row svg { width: 22px; height: 22px; color: var(--tone); }
  .row span { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row b { text-align: right; font-size: 13px; font-weight: 600; color: var(--tone); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .strip { position: relative; height: 8px; border-radius: 4px; overflow: hidden; background: color-mix(in srgb, var(--ink) 11%, transparent); }
  .strip i { position: absolute; top: 0; bottom: 0; }
  .strip .up { background: var(--ok); } .strip .down { background: var(--warn); opacity: .75; }

  .share { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; box-sizing: border-box; padding: 11px; border-radius: 14px; background: var(--panel); font-weight: 600; }
  .share svg { width: 20px; height: 20px; color: var(--blue); }
  .code { justify-self: center; display: grid; justify-items: center; gap: 8px; font-size: 13px; color: var(--muted); text-align: center; }
  .code img { display: block; width: 190px; height: 190px; padding: 12px; border-radius: 16px; background: #fff; object-fit: contain; image-rendering: pixelated; }
  [hidden] { display: none !important; }
${PLAIN_STYLE}
  @container (max-width: 335px) {
    .root { padding: 14px; }
    .node { width: 72px; }
    .row { grid-template-columns: 22px minmax(0, 1fr) auto; gap: 7px 9px; }
    .strip { grid-area: 2 / 1 / auto / -1; }
  }
  @media (prefers-reduced-motion: reduce) { .link.up::after { animation: none; } }
`;

const WIFI_TEMPLATE = `
  <style>${WIFI_STYLE}</style>
  <ha-card>
    <div class="root">
      <div><div class="name"></div><div class="summary" aria-live="polite"></div></div>
      <div class="path">
        <button class="node internet">${plainIcon(WIFI_ICONS.internet)}<b>Internet</b><small></small></button><div class="link first"></div>
        <button class="node router">${plainIcon(WIFI_ICONS.router)}<b>Router</b><small></small></button><div class="link second"></div>
        <div class="node zones">${plainIcon(WIFI_ICONS.wifi)}<b>Wifi</b><small></small></div>
      </div>
      <div class="panel wifi"><div class="top"><span>Zonas</span><span>Últimas 24 horas</span></div><div class="rows"></div></div>
      <div class="panel devices"><div class="top"><span>Aparatos</span><span>Últimas 24 horas</span></div><div class="rows"></div></div>
      <button class="share">${plainIcon(WIFI_ICONS.qr)}<span></span></button>
      <div class="code" hidden><img alt="Código QR del wifi"><span>Apunta con la cámara del móvil para conectarte</span></div>
    </div>
  </ha-card>
`;

class WifiCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = WIFI_TEMPLATE;
    this._days = {};
    this.shadowRoot.addEventListener("click", (ev) => {
      const button = ev.target.closest?.("button");
      if (!button) return;
      if (button.classList.contains("share")) this._share(!this._sharing);
      else if (button.dataset.entity) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: button.dataset.entity } }));
    });
  }

  setConfig(config) {
    const list = (key) => {
      const items = (config?.[key] ?? []).map((i) => (typeof i === "string" ? { entity: i } : i));
      if (items.some((i) => !String(i?.entity ?? "").includes("."))) throw new Error(`Cada elemento de ${key} necesita entity`);
      return items;
    };
    const [zones, devices] = [list("zones"), list("devices")];
    if (!config?.router && !zones.length) throw new Error("Indica al menos router o zones");
    if (config.qr && !String(config.qr).startsWith("image.")) throw new Error("qr tiene que ser una entidad image");
    this._config = { name: "Internet y wifi", ...config, zones, devices };
    applyTheme(this, this._config);
    this._loadedAt = 0;
    this._share(false);
  }

  set hass(hass) {
    this._hass = hass;
    this._load();
    this._render();
  }

  connectedCallback() {
    this._timer = setInterval(() => { this._load(); this._render(); }, 60000);
    this._load();
    this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._share(false);
  }

  getCardSize() { return 7; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("binary_sensor.") && hass.states[id].attributes?.device_class === "connectivity");
    return { router: ids.find((id) => /router/.test(id)) ?? "", zones: ids.filter((id) => !/router/.test(id)).slice(0, 4).map((entity) => ({ entity })) };
  }

  static getConfigForm() {
    const labels = { theme_colors: "Colores del panel", name: "Nombre", internet: "Hay Internet (sensor de conexión)", router: "Router", zones: "Zonas de wifi", devices: "Otros aparatos de la red", qr: "Código QR del wifi" };
    const list = (name) => ({ name, selector: { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
      entity: { label: "Sensor de conexión", required: true, selector: { entity: {} } }, name: { label: "Nombre", selector: { text: {} } },
    } } } });
    return {
      schema: [{ name: "name", selector: { text: {} } }, { name: "internet", selector: { entity: {} } }, { name: "router", selector: { entity: {} } },
        list("zones"), list("devices"), { name: "qr", selector: { entity: { filter: { domain: "image" } } } }, THEME_FIELD],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  _kind(state) { return WIFI_UP.includes(state) ? "up" : WIFI_DOWN.includes(state) ? "down" : "none"; }

  _read(item) {
    const stateObj = this._hass.states[item.entity];
    const attr = stateObj?.attributes ?? {};
    const kind = this._kind(stateObj?.state);
    const ms = Number(attr.monitor_response_time ?? attr.round_trip_time_avg ?? NaN);
    return { entity: item.entity, name: item.name || attr.friendly_name || item.entity, kind, text: kind === "down" ? "No responde" : kind === "none" ? "Sin datos" : ms >= 0 ? (ms < 1 ? "< 1 ms" : `${formatNumber(this._hass, ms, 0)} ms`) : "Responde" };
  }

  // El código lleva la clave del wifi: solo se enseña al pedirlo y se esconde solo.
  _share(on) {
    clearTimeout(this._shareTimer);
    this._sharing = on;
    if (on) this._shareTimer = setTimeout(() => this._share(false), WIFI_QR_MS);
    this._render();
  }

  async _load() {
    if (!this._config || !this.isConnected || !this._hass?.callWS || Date.now() - (this._loadedAt || 0) < WIFI_EVERY_MS) return;
    const ids = [...this._config.zones, ...this._config.devices].map((i) => i.entity);
    if (!ids.length) return;
    const now = Date.now();
    this._loadedAt = now;
    try {
      const history = await this._hass.callWS({
        type: "history/history_during_period", start_time: new Date(now - DAY_MS).toISOString(), end_time: new Date(now).toISOString(),
        entity_ids: [...new Set(ids)], minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      this._days = Object.fromEntries(Object.entries(history ?? {}).map(([id, rows]) => [id, this._parts(rows, now)]));
    } catch {
      this._loadedAt = now - WIFI_EVERY_MS + 60000;
    }
    this._render();
  }

  // Los ratos sin datos quedan vacíos; los tramos iguales seguidos se pintan juntos.
  _parts(rows, now) {
    const start = now - DAY_MS;
    const parts = [];
    rows.forEach((row, i) => {
      const kind = this._kind(row.s);
      const from = Math.max((row.lc ?? row.lu) * 1000, start);
      const to = i + 1 < rows.length ? (rows[i + 1].lc ?? rows[i + 1].lu) * 1000 : now;
      const last = parts[parts.length - 1];
      if (kind === "none" || to <= from) return;
      if (last?.kind === kind && from - last.to < 10 * 60000) last.to = to;
      else parts.push({ kind, from, to });
    });
    return parts.map(({ kind, from, to }) => ({ kind, left: ((from - start) / DAY_MS) * 100, width: ((to - from) / DAY_MS) * 100 }));
  }

  _rows(box, items, icon) {
    box.hidden = !items.length;
    const rows = box.querySelector(".rows");
    if (rows.children.length !== items.length) {
      rows.replaceChildren(...items.map(() => {
        const row = document.createElement("button");
        row.innerHTML = `${plainIcon(WIFI_ICONS[icon])}<span></span><div class="strip"></div><b></b>`;
        return row;
      }));
    }
    items.forEach((item, i) => {
      const row = rows.children[i];
      row.className = `row ${item.kind}`;
      row.dataset.entity = item.entity;
      row.querySelector("span").textContent = item.name;
      row.querySelector("b").textContent = item.text;
      row.querySelector(".strip").replaceChildren(...(this._days[item.entity] ?? []).map((part) => {
        const el = document.createElement("i");
        el.className = part.kind;
        el.style.left = `${part.left}%`;
        el.style.width = `${part.width}%`;
        return el;
      }));
    });
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const c = this._config;
    const zones = c.zones.map((z) => this._read(z));
    const up = zones.filter((z) => z.kind === "up").length;
    const down = zones.filter((z) => z.kind === "down").length;
    const internet = c.internet ? this._read({ entity: c.internet }) : null;
    const router = c.router ? this._read({ entity: c.router }) : null;
    const wifi = !zones.length ? null : up === zones.length ? "up" : up ? "part" : down ? "down" : "none";

    $(".name").textContent = c.name;
    const problem = internet?.kind === "down" ? "Sin Internet" : router?.kind === "down" ? "El router no responde"
      : down ? (down === 1 ? `${zones.find((z) => z.kind === "down").name} no responde` : `${down} zonas no responden`) : "";
    const unknown = [internet, router, ...zones].some((i) => i?.kind === "none");
    $(".summary").textContent = problem || (unknown ? "Faltan datos" : "Todo conectado");
    $(".summary").classList.toggle("warn", Boolean(problem));

    for (const [key, item] of Object.entries({ internet, router })) {
      const node = $(`.node.${key}`);
      node.hidden = !item;
      if (!item) continue;
      node.className = `node ${key} ${item.kind}`;
      node.dataset.entity = item.entity;
      node.querySelector("small").textContent = key === "internet" && item.kind === "up" ? "Funciona" : item.text;
    }
    $(".node.zones").hidden = !wifi;
    $(".node.zones").className = `node zones ${wifi ?? ""}`;
    $(".node.zones small").textContent = `${up} de ${zones.length}`;
    $(".link.first").hidden = !internet || !(router || wifi);
    $(".link.first").classList.toggle("up", internet?.kind === "up" && router?.kind !== "down");
    $(".link.second").hidden = !router || !wifi;
    $(".link.second").classList.toggle("up", router?.kind === "up" && up > 0);

    this._rows($(".wifi"), zones, "wifi");
    this._rows($(".devices"), c.devices.map((d) => this._read(d)), "device");

    const picture = c.qr ? this._hass.states[c.qr]?.attributes?.entity_picture : null;
    const open = Boolean(this._sharing && picture);
    $(".share").hidden = !picture;
    $(".share span").textContent = open ? "Esconder el código" : "Compartir el wifi";
    $(".code").hidden = !open;
    const img = $(".code img");
    if (!open) img.removeAttribute("src");
    else if (img.getAttribute("src") !== picture) img.src = picture;
  }
}

if (!customElements.get("wifi-card")) {
  customElements.define("wifi-card", WifiCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "wifi-card",
    name: "Internet y wifi",
    description: "Internet, router, zonas de wifi, aparatos de la red y un QR para las visitas.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`wifi-card ${VERSION}`);
}

/* ------------------------------------------------------------- calendario-card */

const CALENDAR_REFRESH_MS = 10 * 60000;
const CALENDAR_CREATE = 1;
// Tipo de cita según su título: [palabras, color, dibujo].
const EVENT_KINDS = [
  [/m[eé]dic|doctor|pediatr|dentist|odont|psico|fisio|ginec|oculist|an[aá]lisis|vacuna|hospital|cl[ií]nic|metge|revisi[oó]n m/i, "#fb7185", '<path d="M12 6v12M6 12h12"/><rect x="3.500" y="3.500" width="17" height="17" rx="5"/>'],
  [/cumple|aniver|birthday/i, "#f472b6", '<path d="M4.500 20.500h15v-7h-15zM4.500 16.500c2.500 1.800 5 1.800 7.500 0s5 1.800 7.500 0M12 13.500V9M12 5.500v.1"/>'],
  [/viaje|vuelo|avi[oó]n|hotel|vacacion|tren|viatge/i, "#38bdf8", '<path d="M4 8.500h16v11H4zM9 8.500v-3h6v3M4 13h16"/>'],
  [/renov|pago|pagar|factura|recibo|seguro|impuesto|itv|hipoteca/i, "#fbbf24", '<path d="M3.500 6h17v12h-17zM3.500 10h17M7 14.500h3.500"/>'],
  [/cole|escuela|escola|instituto|examen|clase|tutor[ií]a|extraescolar/i, "#a78bfa", '<path d="m3 9 9-4 9 4-9 4zM7 11v5c3 2 7 2 10 0v-5"/>'],
  [/cena|comida|restaurant|sopar|dinar|barbacoa|fiesta|boda/i, "#fb923c", '<path d="M7.500 3.500v17M5 3.500v5a2.500 2.500 0 0 0 5 0v-5M16.500 20.500v-17c-2 1-3 3.500-3 6.500s1 3.500 3 3.500"/>'],
  [/partido|f[uú]tbol|gimnas|entren|padel|p[aá]del|nataci|carrera|deporte/i, "#4ade80", '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c3.500 5 3.500 12 0 17M12 3.500c-3.500 5-3.500 12 0 17"/>'],
];
const EVENT_OTHER = ["#5eead4", '<rect x="4" y="5.500" width="16" height="15" rx="3"/><path d="M4 10.500h16M8.500 3.500v4M15.500 3.500v4"/>'];
const CALENDAR_ICONS = { prev: '<path d="m14 6-6 6 6 6"/>', next: '<path d="m10 6 6 6-6 6"/>' };
const addDays = (key, days) => new Date(Date.parse(`${key}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

const CALENDAR_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --ink: #fff; --text: #f1f5f9; --paper: #17222f; --panel: #ffffff0f;
    --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --ok: #34d399; --warn: #fb923c; --blue: #38bdf8; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; border-radius: var(--ha-card-border-radius, 20px); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  button:disabled { cursor: not-allowed; opacity: .4; }
  svg { display: block; }
  .root { height: 100%; box-sizing: border-box; align-content: start; padding: 16px; border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent);
    background: var(--bg); display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; color: var(--text); font-size: 14px; line-height: 1.300; }
  .head, .bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .name { font-size: 19px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .new { flex: none; padding: 6px 13px; border-radius: 99px; font-size: 13px; font-weight: 600; background: color-mix(in srgb, var(--ink) 12%, transparent); }
  .notice { padding: 9px 13px; border-radius: 12px; font-weight: 600; color: var(--warn); background: color-mix(in srgb, var(--warn) 14%, transparent); }
  .panel { padding: 13px; border-radius: 15px; background: var(--panel); }

  .hero { display: flex; align-items: center; gap: 14px; width: 100%; box-sizing: border-box; --c: #64748b; }
  .leaf { flex: none; width: 58px; border-radius: 14px; overflow: hidden; text-align: center; background: #f1f5f9; color: #17222f; }
  .leaf small { display: block; padding: 3px 0 2px; font-size: 12px; font-weight: 700; color: #17222f; background: var(--c); }
  .leaf small::first-letter, .when::first-letter, .month::first-letter, .title::first-letter { text-transform: uppercase; }
  .leaf b { display: block; padding: 3px 0 5px; font-size: 27px; line-height: 1.100; font-weight: 700; font-variant-numeric: tabular-nums; }
  .soon .leaf { animation: lift 4s ease-in-out infinite; }
  .live .leaf { animation: glow 2.400s ease-out infinite; }
  @keyframes lift { 0%, 24%, 100% { transform: none; } 8% { transform: translateY(-3px) rotate(-3deg); } 16% { transform: translateY(-2px) rotate(2deg); } }
  @keyframes glow { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c) 65%, transparent); } 80%, 100% { box-shadow: 0 0 0 11px transparent; } }
  .what { flex: 1; min-width: 0; }
  .what small, .what b, .what span { display: block; }
  .when { font-size: 13px; font-weight: 600; color: var(--c); }
  .what b { font-size: 18px; line-height: 1.250; overflow-wrap: anywhere; }
  .what span { font-size: 13px; color: var(--muted); }
  .gone { height: 4px; margin-top: 7px; border-radius: 2px; background: color-mix(in srgb, var(--ink) 12%, transparent); overflow: hidden; }
  .gone i { display: block; height: 100%; border-radius: inherit; background: var(--c); }

  .month { font-size: 15px; font-weight: 600; }
  .turn { display: flex; gap: 4px; }
  .turn button { display: grid; place-items: center; min-width: 34px; height: 32px; padding: 0 6px; border-radius: 10px; font-size: 13px; font-weight: 600; background: color-mix(in srgb, var(--ink) 8%, transparent); box-sizing: border-box; }
  .turn svg { width: 18px; height: 18px; }
  .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; margin-top: 9px; }
  .dow { padding-bottom: 2px; text-align: center; font-size: 12px; color: var(--muted); }
  .day { display: grid; justify-items: center; align-content: center; gap: 3px; height: 39px; border-radius: 11px; font-variant-numeric: tabular-nums; transition: background .2s; }
  .day.end { color: color-mix(in srgb, var(--text) 78%, transparent); }
  .day.other { opacity: .38; }
  .day.today b { display: grid; place-items: center; min-width: 24px; height: 21px; border-radius: 8px; background: var(--text); color: var(--paper); }
  .day b { font-weight: 600; }
  .day.on { background: color-mix(in srgb, var(--ink) 15%, transparent); }
  .marks { display: flex; gap: 3px; height: 6px; }
  .marks i { width: 6px; height: 6px; border-radius: 50%; background: var(--c); }

  .list { display: grid; gap: 4px; }
  .title { font-size: 15px; font-weight: 600; }
  .link { flex: none; padding: 5px 0; font-size: 13px; font-weight: 600; color: var(--blue); }
  .item { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; align-items: center; gap: 11px; width: 100%; padding: 8px 0; }
  .item + .item { border-top: 1px solid color-mix(in srgb, var(--ink) 7%, transparent); }
  .kind { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 11px; color: var(--c); background: color-mix(in srgb, var(--c) 17%, transparent); }
  .kind svg { width: 21px; height: 21px; }
  .item b, .item small { display: block; overflow-wrap: anywhere; }
  .item b { font-weight: 600; }
  .item small { font-size: 13px; color: var(--muted); }
  .item small::first-letter { text-transform: uppercase; }
  .item .more { margin-top: 5px; white-space: pre-line; color: color-mix(in srgb, var(--text) 88%, transparent); }
  .notes .item .more, .notes .what span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
  .item em { font-style: normal; font-size: 13px; color: var(--muted); white-space: nowrap; }
  .empty { color: var(--muted); }

  form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin: 0; }
  .wide { grid-column: 1 / -1; }
  label { display: grid; gap: 4px; min-width: 0; font-size: 13px; color: var(--muted); }
  input:not([type=checkbox]), select { -webkit-appearance: none; appearance: none; font: inherit; font-size: 16px; color: var(--text); color-scheme: dark; box-sizing: border-box; min-width: 0; width: 100%; height: 40px; padding: 0 11px; border: 0; border-radius: 12px; background: color-mix(in srgb, var(--ink) 8%, transparent); }
  select option { color: #17222f; background: #fff; }
  .check { display: flex; align-self: end; height: 40px; align-items: center; gap: 9px; font-size: 14px; color: inherit; cursor: pointer; }
  .check input { width: 19px; height: 19px; margin: 0; accent-color: var(--ok); }
  form button { height: 40px; border-radius: 12px; text-align: center; font-weight: 600; background: color-mix(in srgb, var(--ink) 12%, transparent); }
  form .save { background: var(--ok); color: #10261f; }
  ${PLAIN_STYLE}
  :host(.plain) .leaf { background: color-mix(in srgb, var(--ink) 11%, transparent); color: var(--text); }
  [hidden] { display: none !important; }
  @container (max-width: 335px) { .root { padding: 14px; } .panel { padding: 11px; } .leaf { width: 50px; } .what b { font-size: 16px; } }
  @media (prefers-reduced-motion: reduce) { .soon .leaf, .live .leaf { animation: none; } }
`;

const CALENDAR_TEMPLATE = `
  <style>${CALENDAR_STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head"><div class="name"></div><button class="new" hidden>Añadir</button></div>
      <div class="notice" role="alert" hidden></div>
      <form class="panel" hidden>
        <label class="wide">Qué es<input name="title" maxlength="200" enterkeyhint="done" autocomplete="off" required></label>
        <label class="wide which">Calendario<select name="calendar"></select></label>
        <label>Día<input name="date" type="date" required></label>
        <label class="hours">Hora<input name="time" type="time" required></label>
        <label class="hours">Dura<select name="lasts"><option value="30">30 min</option><option value="60" selected>1 hora</option><option value="90">1 h 30 min</option><option value="120">2 horas</option><option value="180">3 horas</option></select></label>
        <label class="check"><input name="all" type="checkbox">Todo el día</label>
        <button type="button" class="cancel">Cancelar</button><button class="save">Guardar</button>
      </form>
      <button class="panel hero">
        <div class="leaf"><small></small><b></b></div>
        <div class="what"><small class="when"></small><b></b><span></span><div class="gone" hidden><i></i></div></div>
      </button>
      <section class="panel">
        <div class="bar"><div class="month"></div><div class="turn"><button class="now">Hoy</button><button data-turn="-1" aria-label="Mes anterior">${plainIcon(CALENDAR_ICONS.prev)}</button><button data-turn="1" aria-label="Mes siguiente">${plainIcon(CALENDAR_ICONS.next)}</button></div></div>
        <div class="grid"></div>
      </section>
      <section class="panel list">
        <div class="bar"><div class="title"></div><button class="link all">Ver todo</button></div>
        <div class="items"></div>
        <button class="link rest"></button>
      </section>
    </div>
  </ha-card>
`;

class CalendarioCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = CALENDAR_TEMPLATE;
    this._turn = 0;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const on = (sel, action, type = "click") => $(sel).addEventListener(type, action);
    on(".turn", (ev) => {
      const button = ev.target.closest("button");
      if (!button) return;
      this._turn = button.dataset.turn ? this._turn + Number(button.dataset.turn) : 0;
      this._day = null;
      this._update();
    });
    on(".grid", (ev) => {
      const day = ev.target.closest(".day")?.dataset.day;
      if (!day) return;
      this._day = this._day === day ? null : day;
      this._render();
    });
    on(".hero", () => {
      if (!this._first) return;
      this._day = this._first.days[0] < this._today() ? this._today() : this._first.days[0];
      this._turn = this._monthsTo(this._day);
      this._opened = this._first.id;
      this._update();
    });
    on(".all", () => { this._day = null; this._render(); });
    on(".rest", () => { this._more = !this._more; this._render(); });
    on(".items", (ev) => {
      const id = ev.target.closest(".item")?.dataset.id;
      if (!id) return;
      this._opened = this._opened === id ? null : id;
      this._render();
    });
    on(".new", () => ($("form").hidden ? this._openForm() : this._closeForm()));
    on(".cancel", () => this._closeForm());
    on("[name=all]", () => this._syncForm(), "change");
    on("form", (ev) => { ev.preventDefault(); this._save(); }, "submit");
    on("form", (ev) => ev.stopPropagation(), "keydown");
  }

  setConfig(config) {
    const list = config?.calendars ?? (config?.entity ? [config.entity] : []);
    if (!Array.isArray(list) || !list.length) throw new Error("Indica al menos un calendario en calendars");
    const calendars = list.map((c) => (typeof c === "string" ? { entity: c } : c));
    if (calendars.some((c) => !c?.entity?.startsWith?.("calendar."))) throw new Error("Cada elemento de calendars necesita una entidad calendar");
    const max = Number(config.max_items ?? 4);
    const ahead = Number(config.days ?? 60);
    if (!(max >= 1) || !(ahead >= 1 && ahead <= 366)) throw new Error("max_items y days tienen que ser números mayores que cero");
    this._config = { name: "Calendario", add: true, end_time: true, ...config, calendars, max_items: max, days: ahead };
    applyTheme(this, this._config);
    this.shadowRoot.querySelector(".root").classList.toggle("notes", Boolean(this._config.notes));
    this._drawn = null;
    this._events = null;
    this._loadedFor = null;
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._update(), 30000);
    this._update();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._noticeTimer);
    clearTimeout(this._reloadTimer);
  }

  getCardSize() { return 11; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("calendar."));
    return { calendars: (ids.length ? ids.slice(0, 3) : ["calendar.ejemplo"]).map((entity) => ({ entity })) };
  }

  static getConfigForm() {
    const labels = { name: "Nombre", calendars: "Calendarios", max_items: "Citas a la vista", days: "Días por delante", add: "Botón de añadir", end_time: "Hora de fin", notes: "Notas siempre a la vista", theme_colors: "Colores del panel" };
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "calendars", required: true, selector: { object: { multiple: true, label_field: "name", description_field: "entity", fields: {
          entity: { label: "Calendario", required: true, selector: { entity: { filter: { domain: "calendar" } } } }, name: { label: "Nombre", selector: { text: {} } }, color: { label: "Color (#38bdf8)", selector: { text: {} } },
        } } } },
        { name: "max_items", selector: { number: { min: 1, max: 30, step: 1, mode: "box" } } },
        { name: "days", selector: { number: { min: 1, max: 366, step: 1, mode: "box" } } },
        ...["add", "end_time", "notes", "theme_colors"].map((name) => ({ name, selector: { boolean: {} } })),
      ],
      computeLabel: (field) => labels[field.name] ?? field.name,
    };
  }

  /* ---- fechas ---- */

  _format(date, options) { return new Intl.DateTimeFormat(this._hass.locale?.language || "es", { timeZone: this._hass.config?.time_zone, ...options }).format(date); }
  _formatDay(key, options) { return this._format(new Date(`${key}T12:00:00Z`), { ...options, timeZone: "UTC" }); }
  _key(ms) { return new Intl.DateTimeFormat("en-CA", { timeZone: this._hass.config?.time_zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms); }
  _today() { return this._key(Date.now()); }
  _hour(ms) { return this._format(ms, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); }
  _monthsTo(key) {
    const [[y, m], [ty, tm]] = [key, this._today()].map((k) => k.split("-").map(Number));
    return (y - ty) * 12 + m - tm;
  }

  _month() {
    const [y, m] = this._today().split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1 + this._turn, 1, 12)).toISOString().slice(0, 10);
    const start = addDays(first, -((new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7));
    const rows = Math.ceil(((Date.parse(first) - Date.parse(start)) / DAY_MS + new Date(Date.UTC(y, m + this._turn, 0, 12)).getUTCDate()) / 7);
    return { first, days: Array.from({ length: rows * 7 }, (_, i) => addDays(start, i)) };
  }

  /* ---- datos ---- */

  _update() {
    if (!this._config || !this._hass) return;
    if (this.isConnected) this._load();
    this._render();
  }

  async _load(force = false) {
    const today = this._today();
    const { days } = this._month();
    const from = addDays(days[0] < today ? days[0] : today, -1);
    const far = addDays(today, this._config.days);
    const to = addDays(days.at(-1) > far ? days.at(-1) : far, 2);
    const states = this._config.calendars.map(({ entity }) => {
      const s = this._hass.states[entity];
      return [entity, s?.state, s?.attributes?.message, s?.attributes?.start_time];
    });
    const stamp = JSON.stringify([from, to, states]);
    if (!force && stamp === this._loadedFor && Date.now() - this._loadedAt < CALENDAR_REFRESH_MS) return;
    this._loadedFor = stamp;
    this._loadedAt = Date.now();
    const range = `start=${encodeURIComponent(`${from}T00:00:00Z`)}&end=${encodeURIComponent(`${to}T00:00:00Z`)}`;
    const calendars = this._config.calendars;
    const results = await Promise.allSettled(calendars.map(async (c) => this._read(await this._hass.callApi("GET", `calendars/${c.entity}?${range}`), c)));
    if (this._loadedFor !== stamp) return;
    const failed = results.filter((r) => r.status === "rejected").length;
    // Si uno falla, se queda lo último que se sabía de él.
    this._events = results.flatMap((r, i) => (r.status === "fulfilled" ? r.value : (this._events ?? []).filter((e) => e.calendar === calendars[i].entity)))
      .sort((a, b) => (a.days[0] === b.days[0] ? (a.start ?? 0) - (b.start ?? 0) : a.days[0] < b.days[0] ? -1 : 1));
    this._failed = failed;
    if (failed) this._loadedAt = Date.now() - CALENDAR_REFRESH_MS + 60000;
    this._render();
  }

  _read(events, calendar) {
    return events.map((e) => {
      const allDay = !e.start?.dateTime;
      const start = allDay ? null : Date.parse(e.start.dateTime);
      const end = allDay ? null : Math.max(start, Date.parse(e.end?.dateTime ?? e.start.dateTime));
      const first = allDay ? e.start?.date : this._key(start);
      // El final de Home Assistant no cuenta: un día entero acaba en el siguiente.
      const last = allDay ? addDays(e.end?.date ?? addDays(first, 1), -1) : this._key(Math.max(start, end - 1));
      const days = [first];
      while (days.at(-1) < last && days.length < 400) days.push(addDays(days.at(-1), 1));
      const title = String(e.summary ?? "").trim() || "Sin título";
      const [, color, drawing] = EVENT_KINDS.find(([words]) => words.test(title)) ?? [null, ...EVENT_OTHER];
      return {
        id: `${calendar.entity}|${e.uid ?? title}|${start ?? first}`, calendar: calendar.entity, title, allDay, start, end, days, drawing,
        color: /^#[0-9a-f]{3,8}$/i.test(calendar.color ?? "") ? calendar.color : color,
        place: String(e.location ?? "").trim(), text: String(e.description ?? "").trim(),
      };
    }).filter((e) => e.days[0]);
  }

  /* ---- añadir ---- */

  _writable() { return this._config.calendars.filter((c) => (this._hass.states[c.entity]?.attributes?.supported_features ?? 0) & CALENDAR_CREATE); }

  _openForm() {
    const form = this.shadowRoot.querySelector("form");
    form.reset();
    const select = form.elements.calendar;
    select.replaceChildren(...this._writable().map((c) => new Option((c.name || this._hass.states[c.entity]?.attributes?.friendly_name || c.entity).trim(), c.entity)));
    form.querySelector(".which").hidden = select.options.length < 2;
    form.elements.date.value = this._day ?? this._today();
    const next = (Number(this._hour(Date.now()).slice(0, 2)) + 1) % 24;
    form.elements.time.value = `${String(next).padStart(2, "0")}:00`;
    form.hidden = false;
    this._syncForm();
    this._render();
    form.elements.title.focus();
  }

  _closeForm() {
    this.shadowRoot.querySelector("form").hidden = true;
    this._render();
  }

  _syncForm() {
    const form = this.shadowRoot.querySelector("form");
    const all = form.elements.all.checked;
    for (const el of form.querySelectorAll(".hours")) el.hidden = all;
    form.elements.time.required = !all;
  }

  async _save() {
    const form = this.shadowRoot.querySelector("form");
    const { title, calendar, date, time, lasts, all } = form.elements;
    const summary = title.value.trim();
    if (!summary || this._saving) return;
    const data = { entity_id: calendar.value, summary };
    if (all.checked) Object.assign(data, { start_date: date.value, end_date: addDays(date.value, 1) });
    else {
      // Hora de pared: se suma la duración sin pasar por la zona horaria.
      const end = new Date(Date.parse(`${date.value}T${time.value.slice(0, 5)}:00Z`) + Number(lasts.value) * 60000).toISOString();
      Object.assign(data, { start_date_time: `${date.value} ${time.value.slice(0, 5)}:00`, end_date_time: `${end.slice(0, 10)} ${end.slice(11, 19)}` });
    }
    const save = form.querySelector(".save");
    this._saving = save.disabled = true;
    try {
      await this._hass.callService("calendar", "create_event", data);
      this._day = date.value;
      this._turn = this._monthsTo(date.value);
      this._closeForm();
      this._load(true);
      // Algunos calendarios de Internet tardan un poco en enseñar lo nuevo.
      clearTimeout(this._reloadTimer);
      this._reloadTimer = setTimeout(() => this._load(true), 5000);
    } catch {
      const notice = this.shadowRoot.querySelector(".notice");
      this._saveFailed = true;
      notice.textContent = "No se ha podido guardar la cita";
      notice.hidden = false;
      clearTimeout(this._noticeTimer);
      this._noticeTimer = setTimeout(() => { this._saveFailed = false; this._render(); }, 6000);
    }
    this._saving = save.disabled = false;
  }

  /* ---- pintado ---- */

  _make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  _distance(event) {
    const today = this._today();
    const now = Date.now();
    if (event.allDay ? event.days.includes(today) : event.start <= now && event.end > now) return event.allDay ? "Hoy" : "Ahora";
    const days = Math.round((Date.parse(event.days[0]) - Date.parse(today)) / DAY_MS);
    if (days < 0 || (!event.allDay && event.end <= now)) return "Pasada";
    if (days === 0) {
      const minutes = Math.ceil((event.start - now) / 60000);
      return minutes < 60 ? `En ${minutes} min` : `En ${Math.round(minutes / 60)} h`;
    }
    return days === 1 ? "Mañana" : `En ${days} días`;
  }

  _times(event) {
    const lasts = event.days.length > 1;
    const until = this._formatDay(event.days.at(-1), { day: "numeric", month: "short" });
    if (event.allDay) return lasts ? `Hasta el ${until}` : "Todo el día";
    if (lasts && event.end - event.start >= DAY_MS) return `${this._hour(event.start)} · hasta el ${until}`;
    return this._config.end_time && event.end > event.start ? `${this._hour(event.start)}–${this._hour(event.end)}` : this._hour(event.start);
  }

  _render() {
    if (!this._config || !this._hass) return;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const today = this._today();
    const now = Date.now();
    const events = this._events ?? [];
    const next = events.filter((e) => (e.allDay ? e.days.at(-1) >= today : e.end > now));
    // Lo que tiene hora manda sobre lo que dura todo el día.
    this._first = next.find((e) => !e.allDay && e.days[0] <= today) ?? next[0];
    $(".name").textContent = this._config.name;
    $(".new").hidden = !this._config.add || !this._writable().length;
    $(".new").textContent = $("form").hidden ? "Añadir" : "Cerrar";
    if (!this._saveFailed) {
      $(".notice").hidden = !this._failed;
      $(".notice").textContent = this._failed ? (this._config.calendars.length > this._failed ? "Un calendario no responde" : "El calendario no responde") : "";
    }
    const signature = JSON.stringify([today, Math.floor(now / 60000), this._turn, this._day, this._opened, this._more, this._failed, this._events]);
    if (signature === this._drawn) return;
    this._drawn = signature;
    this._renderHero($, today, now);
    this._renderMonth($, today, events);
    this._renderList($, today, next, events);
  }

  _renderHero($, today, now) {
    const event = this._first;
    const day = !event || event.days[0] < today ? today : event.days[0];
    const live = Boolean(event && !event.allDay && event.start <= now);
    $(".hero").className = `panel hero ${live ? "live" : event && day === today ? "soon" : ""}`;
    $(".hero").style.setProperty("--c", event?.color ?? "#94a3b8");
    $(".hero").disabled = !event;
    $(".hero").style.opacity = 1;
    $(".leaf small").textContent = this._formatDay(day, { month: "short" }).replace(".", "");
    $(".leaf b").textContent = String(Number(day.slice(8)));
    $(".when").textContent = event ? this._distance(event) : this._formatDay(today, { weekday: "long" });
    $(".what b").textContent = event ? event.title : this._events ? "Nada previsto" : "Cargando…";
    $(".what span").textContent = event ? [day === today ? "" : this._formatDay(day, { weekday: "long" }).replace(/^./, (l) => l.toUpperCase()), this._times(event), event.place, this._config.notes && event.text].filter(Boolean).join(" · ") : "";
    $(".gone").hidden = !live;
    if (live) $(".gone i").style.width = `${clamp(((now - event.start) / (event.end - event.start || 1)) * 100, 2, 100)}%`;
  }

  _renderMonth($, today, events) {
    const { first, days } = this._month();
    $(".month").textContent = this._formatDay(first, { month: "long", ...(first.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }) });
    $(".now").hidden = !this._turn;
    const focus = this.shadowRoot.activeElement?.dataset?.day;
    $(".grid").replaceChildren(
      ...days.slice(0, 7).map((key) => this._make("div", "dow", this._formatDay(key, { weekday: "narrow" }))),
      ...days.map((key, i) => {
        const inside = events.filter((e) => e.days.includes(key));
        const cell = this._make("button", `day ${i % 7 > 4 ? "end" : ""} ${key.slice(0, 7) === first.slice(0, 7) ? "" : "other"} ${key === today ? "today" : ""} ${key === this._day ? "on" : ""}`);
        cell.dataset.day = key;
        const marks = this._make("div", "marks");
        marks.append(...[...new Set(inside.map((e) => e.color))].slice(0, 3).map((color) => {
          const dot = this._make("i");
          dot.style.setProperty("--c", color);
          return dot;
        }));
        cell.append(this._make("b", "", String(Number(key.slice(8)))), marks);
        cell.setAttribute("aria-label", `${this._formatDay(key, { weekday: "long", day: "numeric", month: "long" })}: ${inside.map((e) => e.title).join(", ") || "nada"}`);
        cell.setAttribute("aria-pressed", String(key === this._day));
        return cell;
      }),
    );
    if (focus) $(`[data-day="${focus}"]`)?.focus();
  }

  _renderList($, today, next, events) {
    const day = this._day;
    const all = day ? events.filter((e) => e.days.includes(day)) : next.filter((e) => e !== this._first);
    const shown = day || this._more ? all : all.slice(0, this._config.max_items);
    $(".list").hidden = !day && !all.length;
    $(".title").textContent = day ? this._formatDay(day, { weekday: "long", day: "numeric", month: "long" }) : "Después";
    $(".all").hidden = !day;
    $(".rest").hidden = Boolean(day) || all.length <= this._config.max_items;
    $(".rest").textContent = this._more ? "Ver menos" : `Ver ${all.length - this._config.max_items} más`;
    const focus = this.shadowRoot.activeElement?.dataset?.id;
    $(".items").replaceChildren(...(shown.length ? shown.map((event) => {
      const detail = [event.place, event.text].filter(Boolean).join("\n");
      const el = this._make("button", "item");
      el.dataset.id = event.id;
      el.style.setProperty("--c", event.color);
      const icon = this._make("span", "kind");
      icon.innerHTML = plainIcon(event.drawing);
      const body = this._make("div");
      const start = event.days[0] < today && !day ? today : event.days[0];
      body.append(this._make("b", "", event.title), this._make("small", "", [day ? "" : this._formatDay(start, { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, ""), this._times(event)].filter(Boolean).join(" · ")));
      if (detail && (this._config.notes || this._opened === event.id)) body.append(this._make("small", "more", detail));
      el.setAttribute("aria-expanded", String(Boolean(detail) && (this._config.notes || this._opened === event.id)));
      el.append(icon, body, this._make("em", "", this._distance(event)));
      return el;
    }) : [this._make("div", "empty", "Nada este día")]));
    if (focus) [...this.shadowRoot.querySelectorAll(".item")].find((el) => el.dataset.id === focus)?.focus();
  }
}

if (!customElements.get("calendario-card")) {
  customElements.define("calendario-card", CalendarioCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "calendario-card",
    name: "Calendario",
    description: "Lo próximo, el mes de un vistazo y las citas que vienen, con un botón para añadir.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`calendario-card ${VERSION}`);
}

/* ----------------------------------------------------------------- movil-card */

const MOBILE_REFRESH_MS = 15000;
const MOBILE_ICONS = {
  home: ENERGY_ICONS.home,
  pool: '<path d="M8 15V6.500a2 2 0 0 1 4 0M14 15V6.500a2 2 0 0 1 4 0M8 9.500h6M8 12.500h6M3 18.500c1.500 0 1.500 1 3 1s1.500-1 3-1 1.500 1 3 1 1.500-1 3-1 1.500 1 3 1 1.500-1 3-1"/>',
  bin: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 11v5.500M13.500 11v5.500"/>',
  open: '<path d="m7 10 5 5 5-5"/>',
};

const mobileNumber = (hass, id) => {
  const raw = id ? hass.states[id]?.state : null;
  return raw === undefined || raw === null || String(raw).trim() === "" || !Number.isFinite(Number(raw)) ? null : Number(raw);
};
const mobileWatts = (hass, id) => {
  const value = mobileNumber(hass, id);
  return value === null ? null : hass.states[id].attributes?.unit_of_measurement === "kW" ? value * 1000 : value;
};
const mobileDegrees = (hass, value) => (value === null ? "—" : `${formatNumber(hass, value, 1)}°`);
const mobileItems = (list) => (list ?? []).map((i) => (typeof i === "string" ? { entity: i } : i));

// Resumen de cada tarjeta: título, dato, detalle, icono y tono (on, hot, cold, warn, good o nada).
const MOBILE_SUMMARY = {
  "alarma-card": (hass, c) => {
    const state = hass.states[c.entity]?.state;
    const [value, kind] = ALARM_STATES[state] ?? ["Sin conexión", "wait"];
    const open = mobileItems(c.sensors).filter((s) => hass.states[s.entity]?.state === "on" && ["door", "window", "opening", "garage_door"].includes(hass.states[s.entity].attributes?.device_class)).length;
    return { title: "Alarma", value, note: open ? `${open} ${open === 1 ? "abierta" : "abiertas"}` : "", icon: plainIcon(ALARM_ICONS[kind === "armed" ? "safe" : kind === "off" ? "shield" : "alert"]), tone: { armed: "good", off: "" }[kind] ?? "warn", loud: !["armed", "off"].includes(kind) };
  },
  "clima-card": (hass, c) => {
    const zones = (c.zones ?? [{ entity: c.entity }]).map((z) => (typeof z === "string" ? { entity: z } : z)).map((z) => {
      const raw = hass.states[z.entity];
      const { state, attr: attributes } = climateView(z, raw?.state, raw?.attributes);
      const works = Boolean(state) && !["unavailable", "unknown"].includes(state);
      return { name: z.name || attributes.friendly_name || z.entity, works, state, action: attributes.hvac_action, now: works && Number.isFinite(attributes.current_temperature) ? attributes.current_temperature : null };
    });
    const shown = zones.find((z) => z.now !== null);
    const on = zones.find((z) => z.works && z.state !== "off");
    const doing = on ? CLIMATE_ACTIONS[on.action] ?? [CLIMATE_MODES[on.state]?.[0] ?? on.state, CLIMATE_MODES[on.state]?.[2] ?? ""] : null;
    return { title: shown?.name ?? "Clima", value: mobileDegrees(hass, shown?.now ?? null), note: on ? `${on === shown ? "" : `${on.name}: `}${doing[0]}` : zones.some((z) => z.works) ? "Apagado" : "Sin conexión", icon: plainIcon(CLIMATE_ICONS.flame), tone: { hot: "hot", cold: "cold", air: "cold" }[doing?.[1]] ?? "" };
  },
  "luces-card": (hass, c) => {
    const lights = mobileItems(c.lights).map((l) => hass.states[l.entity]?.state);
    const lit = lights.filter((s) => s === "on").length;
    const down = lights.filter((s) => !s || ["unavailable", "unknown"].includes(s)).length;
    return { title: "Luces", value: lit ? `${lit} ${lit === 1 ? "encendida" : "encendidas"}` : down === lights.length ? "Sin conexión" : "Apagadas", note: down && down < lights.length ? `${down} sin conexión` : "", icon: plainIcon(ICONS.light), tone: lit ? "on" : "" };
  },
  "energia-card": (hass, c) => {
    const [house, solar, grid] = [c.house, c.solar, c.grid_import].map((id) => mobileWatts(hass, id));
    const own = !(house > 0) ? null : grid !== null ? house - grid : solar;
    const share = own === null ? null : Math.round(clamp(own / house, 0, 1) * 100);
    const value = house === null ? "—" : house >= 1000 ? `${formatNumber(hass, house / 1000, 2)} kW` : `${formatNumber(hass, house, 0)} W`;
    return { title: "Consumo", value, note: share === null ? "" : `${share} % solar`, icon: plainIcon(MOBILE_ICONS.home), tone: share === null ? "" : share >= 50 ? "on" : "cold" };
  },
  "piscina-card": (hass, c) => {
    const state = hass.states[c.pump]?.state;
    const hours = mobileNumber(hass, c.hours);
    const target = Number(c.target_hours ?? DEFAULTS.target_hours);
    return { title: c.name || "Piscina", value: { on: "En marcha", off: "Parada" }[state] ?? "Sin conexión", note: hours === null ? "" : `${formatNumber(hass, hours, 1)} de ${formatNumber(hass, target, 1)} h`, icon: plainIcon(MOBILE_ICONS.pool), tone: state === "on" ? "good" : "" };
  },
  "tiempo-card": (hass, c) => {
    const [low, high] = [c.temperature_min, c.temperature_max].map((id) => mobileNumber(hass, id));
    const sky = hass.states[c.weather];
    const own = Number.isFinite(sky?.attributes?.temperature) ? sky.attributes.temperature : null;
    const works = sky && !["unavailable", "unknown"].includes(sky.state);
    return { title: "Fuera", value: mobileDegrees(hass, mobileNumber(hass, c.temperature) ?? own), note: low !== null && high !== null ? `${mobileDegrees(hass, low)} a ${mobileDegrees(hass, high)}` : "", icon: works ? skyIcon(sky.state) : plainIcon(ICONS.sun), tone: "" };
  },
  "dia-card": (hass, c) => {
    const { message, start_time: start } = hass.states[c.bins]?.attributes ?? {};
    const day = (ms) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: hass.config?.time_zone });
    const date = String(start ?? "").slice(0, 10);
    const when = !date ? "" : date <= day(Date.now()) ? "Hoy" : date === day(Date.now() + DAY_MS) ? "Mañana"
      : new Intl.DateTimeFormat(hass.locale?.language || "es", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).replace(/^./, (l) => l.toUpperCase());
    return { title: "Basura", value: message || "Nada previsto", note: message ? when : "", icon: plainIcon(MOBILE_ICONS.bin), tone: message && when === "Hoy" ? "on" : "" };
  },
  "calendario-card": (hass, c) => {
    const [first] = mobileItems(c.calendars ?? [c.entity]).map((i) => hass.states[i.entity]?.attributes ?? {}).filter((a) => a.message && a.start_time)
      .sort((a, b) => (a.start_time < b.start_time ? -1 : 1));
    const [date, time] = String(first?.start_time ?? "").split(" ");
    const day = new Date().toLocaleDateString("sv-SE", { timeZone: hass.config?.time_zone });
    const when = !first ? "" : date <= day ? "Hoy" : date === addDays(day, 1) ? "Mañana"
      : new Intl.DateTimeFormat(hass.locale?.language || "es", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).replace(/\./g, "").replace(/^./, (l) => l.toUpperCase());
    return { title: "Calendario", value: first?.message ?? "Nada previsto", note: first && !first.all_day && date >= day ? `${when} · ${time.slice(0, 5)}` : when, icon: plainIcon(EVENT_OTHER[1]), tone: when === "Hoy" ? "on" : "" };
  },
  "wifi-card": (hass, c) => {
    const states = mobileItems(c.zones).map((z) => hass.states[z.entity]?.state);
    const up = states.filter((s) => WIFI_UP.includes(s)).length;
    const cut = [c.internet, c.router].some((id) => id && WIFI_DOWN.includes(hass.states[id]?.state));
    return { title: "Internet", value: cut ? "Sin conexión" : "Funciona", note: states.length ? `Wifi: ${up} de ${states.length}` : "", icon: plainIcon(WIFI_ICONS.wifi), tone: cut || up < states.length ? "warn" : "cold", loud: cut };
  },
  error: (hass, c) => ({ title: c.name, value: "Error", note: c.reason, icon: plainIcon(HEALTH_ICONS.broken), tone: "warn", loud: true }),
  "salud-card": (hass, c) => ({ title: "Salud", value: c.name || "Salud de la casa", note: "", icon: plainIcon(HEALTH_ICONS.broken), tone: "" }),
};

const MOBILE_STYLE = `
  :host { display: block; container-type: inline-size; --muted: #a9b8cc; --bg: linear-gradient(160deg, #1b2a3f, #131e2e); --blue: #38bdf8; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  svg { display: block; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; color: #f1f5f9; font-size: 14px; line-height: 1.300; }
  .tile { position: relative; min-width: 0; display: grid; grid-template-columns: 38px minmax(0, 1fr); align-items: center; gap: 0 11px; min-height: 76px; box-sizing: border-box; padding: 11px 12px;
    border-radius: 18px; background: var(--bg); box-shadow: inset 0 0 0 1px #ffffff14; --tone: #94a3b8; transition: box-shadow .25s; }
  .tile.on { --tone: #fbbf24; } .tile.hot { --tone: #fb923c; } .tile.cold { --tone: #38bdf8; } .tile.warn { --tone: #fbbf24; } .tile.good { --tone: #34d399; }
  .tile[aria-expanded="true"] { box-shadow: inset 0 0 0 2px #e2e8f0; }
  .mark { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; color: var(--tone); background: color-mix(in srgb, var(--tone) 18%, transparent); }
  .mark svg { width: 23px; height: 23px; }
  .i-sun, .i-bolt { stroke: #fbbf24; } .i-moon { stroke: #fde68a; } .i-cloud { stroke: #cbd5e1; }
  .i-rain { stroke: var(--blue); } .i-snow { stroke: #e0f2fe; stroke-width: 2.600; } .i-fog, .i-wind { stroke: #94a3b8; }
  .words { min-width: 0; }
  .words small, .words b, .words span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .words small, .words span { font-size: 12px; color: var(--muted); }
  .words b { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .loud .words b { color: var(--tone); }
  .error .words span { white-space: normal; }
  .camera { grid-column: 1 / -1; display: block; padding: 0; overflow: hidden; aspect-ratio: 16 / 9; background: #0b1320; }
  .camera img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .camera::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px #ffffff14; background: linear-gradient(transparent 60%, #0b1320cc); }
  .camera[aria-expanded="true"]::after { box-shadow: inset 0 0 0 2px #e2e8f0; }
  .camera .words { position: absolute; z-index: 1; left: 14px; right: 14px; bottom: 10px; }
  .camera .words span { color: #dbe4ee; }
  .full { grid-column: 1 / -1; min-width: 0; animation: show .25s ease-out; }
  @keyframes show { from { opacity: 0; transform: translateY(-8px); } }
  [hidden] { display: none !important; }
  @container (max-width: 335px) { .tile:not(.camera) { grid-template-columns: 30px minmax(0, 1fr); gap: 0 8px; padding: 10px 8px; } .mark { width: 30px; height: 30px; } .mark svg { width: 19px; height: 19px; } .words b { font-size: 14px; } }
  @media (prefers-reduced-motion: reduce) { .full { animation: none; } }
`;

class MovilCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${MOBILE_STYLE}</style><div class="grid"></div>`;
    this._open = -1;
    this._grid = this.shadowRoot.querySelector(".grid");
    this._grid.addEventListener("click", (ev) => {
      const tile = ev.target.closest?.(".tile");
      if (tile) this._toggle(this._tiles.indexOf(tile));
    });
  }

  setConfig(config) {
    const cards = config?.cards;
    if (!Array.isArray(cards) || !cards.length) throw new Error("Indica las tarjetas en cards");
    this._cards = cards.map((card) => {
      const tag = String(card?.type ?? "").replace(/^custom:/, "");
      // Una tarjeta mal configurada enseña su error en su recuadro y no deja sin panel a las demás.
      try {
        if (tag !== "camaras-card" && !Object.hasOwn(MOBILE_SUMMARY, tag)) throw new Error(`No admite ${card?.type ?? "una tarjeta sin type"}`);
        document.createElement(tag).setConfig(card);
        return { tag, config: card };
      } catch (err) {
        return { tag: "error", config: { name: card?.name || tag || "Tarjeta", reason: err.message } };
      }
    });
    this._full?.remove();
    this._full = null;
    this._open = -1;
    this._tiles = this._cards.map(({ tag }) => {
      const tile = document.createElement("button");
      tile.className = tag === "camaras-card" ? "tile camera" : "tile";
      tile.innerHTML = `${tag === "camaras-card" ? '<img alt="" hidden>' : '<span class="mark"></span>'}<span class="words"><small></small><b></b><span></span></span>`;
      tile.setAttribute("aria-expanded", "false");
      return tile;
    });
    this._grid.replaceChildren(...this._tiles);
    this._shotAt = 0;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const card = this._full?.firstElementChild;
    if (card) card.hass = hass;
    this._render();
    if (!this._shotAt) this._shoot();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._shoot(), MOBILE_REFRESH_MS);
    this._wake = () => { if (!document.hidden) this._shoot(); };
    document.addEventListener("visibilitychange", this._wake);
    this._shoot();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    document.removeEventListener("visibilitychange", this._wake);
  }

  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  _toggle(index) {
    if (this._cards[index]?.tag === "error") return;
    this._full?.remove();
    this._full = null;
    this._open = this._open === index ? -1 : index;
    this._tiles.forEach((tile, i) => tile.setAttribute("aria-expanded", String(i === this._open)));
    if (this._open < 0) return;
    const { tag, config } = this._cards[index];
    const card = document.createElement(tag);
    card.setConfig(config);
    this._full = document.createElement("div");
    this._full.className = "full";
    this._full.append(card);
    this._rowEnd(index).after(this._full);
    if (this._hass) card.hass = this._hass;
    this._tiles[index].scrollIntoView?.({ block: "start", behavior: "smooth" });
  }

  // La tarjeta completa se abre debajo de la fila tocada, sin separar sus dos recuadros.
  _rowEnd(index) {
    let column = 0;
    for (let i = 0; i < this._tiles.length; i += 1) {
      const wide = this._cards[i].tag === "camaras-card";
      if (wide) column = 0;
      const ends = wide || column === 1 || i === this._tiles.length - 1 || this._cards[i + 1].tag === "camaras-card";
      if (i >= index && ends) return this._tiles[i];
      column = ends ? 0 : 1;
    }
    return this._tiles[index];
  }

  _shoot() {
    if (!this._hass || !this._cards || !this.isConnected || document.hidden) return;
    this._cards.forEach(({ tag, config }, i) => {
      if (tag !== "camaras-card") return;
      const { entity } = mobileItems(config.cameras)[0];
      const works = () => !["unavailable", undefined].includes(this._hass.states[entity]?.state);
      const picture = this._hass.states[entity]?.attributes?.entity_picture;
      if (!picture || !works()) return;
      this._shotAt = Date.now();
      const url = `${picture}${picture.includes("?") ? "&" : "?"}width=640&height=360&_=${this._shotAt}`;
      const image = new Image();
      image.onload = () => {
        const img = this._tiles[i]?.querySelector("img");
        if (img && works()) { img.src = image.src; img.hidden = false; }
      };
      image.src = this._hass.hassUrl?.(url) ?? url;
    });
  }

  _render() {
    if (!this._hass || !this._cards) return;
    this._cards.forEach(({ tag, config }, i) => {
      const tile = this._tiles[i];
      let info;
      if (tag === "camaras-card") {
        const [camera] = mobileItems(config.cameras);
        const works = !["unavailable", undefined].includes(this._hass.states[camera.entity]?.state);
        info = { title: "", value: camera.name || this._hass.states[camera.entity]?.attributes?.friendly_name || "Cámara", note: works ? "" : "Sin conexión" };
        if (!works) tile.querySelector("img").hidden = true;
      } else {
        info = MOBILE_SUMMARY[tag](this._hass, config);
        tile.className = `tile ${info.tone}${info.loud ? " loud" : ""}${tag === "error" ? " error" : ""}`;
        const mark = tile.querySelector(".mark");
        if (mark.dataset.icon !== info.icon) { mark.innerHTML = info.icon; mark.dataset.icon = info.icon; }
      }
      tile.querySelector("small").textContent = info.title;
      tile.querySelector("b").textContent = info.value;
      const note = tile.querySelector(".words span");
      note.textContent = info.note;
      note.hidden = !info.note;
    });
  }
}

if (!customElements.get("movil-card")) {
  customElements.define("movil-card", MovilCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "movil-card",
    name: "Panel móvil",
    description: "La casa en una pantalla: un recuadro por tarjeta que la abre al tocarlo.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`movil-card ${VERSION}`);
}
