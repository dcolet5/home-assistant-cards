/* home-assistant-cards · piscina-card
 * Tarjeta de piscina para Home Assistant. Sin dependencias ni compilación.
 */
const VERSION = "2.0.0";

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
const RING = 2 * Math.PI * 42;

const ICONS = {
  pump: '<circle cx="12" cy="12" r="9"/><path d="M12 12c0-4 1-6 3.500-6.500M12 12c3.500 2 4.700 3.900 3.900 6.300M12 12c-3.500 2-5.700 1.900-7.400.2"/><circle cx="12" cy="12" r="1.400"/>',
  light: '<path d="M9 17.500c0-2.500-3-4-3-7.500a6 6 0 0 1 12 0c0 3.500-3 5-3 7.500zM10 21h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  robot: '<rect x="4" y="9" width="16" height="8" rx="3"/><circle cx="7.500" cy="19" r="1.800"/><circle cx="16.500" cy="19" r="1.800"/><path d="M9 13h6M12 9V5M9.500 5h5"/>',
};

const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const STYLE = `
  :host { display: block; container-type: inline-size; --accent: var(--primary-color, #0b84b5); --muted: var(--secondary-text-color);
    --groove: var(--divider-color, #d8dee2); --good: #2a9d74; --warn: #c2570c; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 8px; }
  button:disabled { cursor: not-allowed; opacity: .5; }
  svg { display: block; }

  .root { padding: 18px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; color: var(--primary-text-color); font-size: 14px; line-height: 1.350; }
  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .name { font-size: 16px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status { white-space: nowrap; color: var(--muted); }
  .pumping .status { color: var(--primary-text-color); font-weight: 500; }

  .main { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .temp { min-width: 0; }
  .temp b { display: block; font-size: 46px; line-height: 1.050; font-weight: 500; letter-spacing: -.02em; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .temp span { display: block; margin-top: 6px; color: var(--muted); }
  .temp.stale b { opacity: .5; }
  .temp.stale span { color: var(--primary-text-color); }

  .hours { flex: none; text-align: center; }
  .dial { position: relative; width: 104px; height: 104px; margin: 0 auto; }
  .dial svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .dial circle { fill: none; stroke-width: 8; stroke-linecap: round; }
  .groove { stroke: var(--groove); }
  .arc { stroke: var(--accent); stroke-dasharray: ${RING}; stroke-dashoffset: ${RING}; transition: stroke-dashoffset .8s ease-out; }
  .sweep { display: none; stroke: #fff; stroke-dasharray: 16 ${RING - 16}; opacity: .7; transform-origin: 50% 50%; }
  .pumping .sweep { display: block; animation: spin 4s linear infinite; }
  .value { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .value b { font-size: 20px; line-height: 1.200; font-weight: 600; font-variant-numeric: tabular-nums; }
  .value .note { font-size: 12px; color: var(--muted); }
  .hours .label { display: block; margin-top: 6px; color: var(--muted); }

  .ph { display: block; width: 100%; }
  .line { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .line b { font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .ph .note { font-weight: 500; text-align: right; }
  .track { position: relative; height: 6px; margin-top: 12px; border-radius: 3px; background: var(--groove); }
  .zone { position: absolute; top: 0; bottom: 0; border-radius: 3px; background: var(--good); }
  .pin { position: absolute; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; box-sizing: border-box;
    background: var(--ha-card-background, var(--card-background-color, #fff)); border: 4px solid var(--good); transition: left .8s ease-out; }
  .off .pin { border-color: var(--warn); }
  .limits { position: relative; height: 16px; margin-top: 6px; font-size: 12px; color: var(--muted); }
  .limits span { position: absolute; transform: translateX(-50%); }

  .plan { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; }
  .plan .alert { font-weight: 600; }
  .energy { color: var(--muted); }
  .sunny { display: flex; align-items: center; gap: 8px; font-weight: 500; }
  .sunny svg { width: 20px; height: 20px; flex: none; color: #d18a00; }

  .actions { display: flex; gap: 8px; }
  .actions button { flex: 1 1 0; min-width: 0; padding: 12px 4px 10px; display: grid; justify-items: center; gap: 2px;
    border-radius: 14px; background: var(--secondary-background-color, #eef2f4); transition: background .3s; }
  .actions svg { width: 24px; height: 24px; margin-bottom: 4px; }
  .actions .title { font-weight: 500; }
  .actions .state { font-size: 12px; color: var(--muted); white-space: nowrap; }
  .actions .on { background: color-mix(in srgb, var(--accent) 18%, var(--ha-card-background, var(--card-background-color, #fff))); }
  .actions .on svg { color: var(--accent); }
  .actions .on .state { color: inherit; }
  .actions .ask { background: var(--warn); color: #fff; }
  .actions .ask .state { color: #fff; font-weight: 600; }
  .actions .on.pump svg { animation: spin 3s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  [hidden] { display: none !important; }

  @container (max-width: 340px) {
    .root { padding: 16px; }
    .main { gap: 10px; }
    .temp b { font-size: 34px; }
    .dial { width: 92px; height: 92px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pumping .sweep { display: none; }
    .actions .on.pump svg { animation: none; }
    .arc, .pin { transition: none; }
  }
`;

const action = (key) => `<button class="${key}" data-toggle="${key}">${icon(key)}<span class="title">${LABELS[key]}</span><span class="state"></span></button>`;

const TEMPLATE = () => `
  <style>${STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="head"><div class="name"></div><div class="status"></div></div>
      <div class="main">
        <button class="temp" data-info="temperature"><b></b><span></span></button>
        <button class="hours" data-info="hours">
          <div class="dial">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle class="groove" cx="50" cy="50" r="42"/><circle class="arc" cx="50" cy="50" r="42"/><circle class="sweep" cx="50" cy="50" r="42"/>
            </svg>
            <div class="value"><b></b><span class="note"></span></div>
          </div>
          <span class="label"></span>
        </button>
      </div>
      <button class="ph" data-info="ph">
        <div class="line"><b></b><span class="note"></span></div>
        <div class="track"><div class="zone"></div><div class="pin"></div></div>
        <div class="limits"><span class="min"></span><span class="max"></span></div>
      </button>
      <div class="plan"><span class="when"></span><span class="energy"></span></div>
      <div class="sunny" hidden>${icon("sun")}<span></span></div>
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

  getCardSize() { return 7; }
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
      temperature: "Temperatura del agua", ph: "pH", energy: "Consumo del motor hoy (kWh)", surplus: "Excedente solar (W)", hours: "Horas de depuradora hoy",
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

    // Con el motor parado algunos enchufes conservan el último consumo: no se muestra.
    const watts = this._number("power");
    const pump = this._state("pump");
    let status = "";
    if (c.pump) {
      if (!pump || pump.state === "unavailable" || pump.state === "unknown") status = "Motor sin conexión";
      else if (pumping) status = watts === null ? "En marcha" : `En marcha · ${this._format(watts, 0)} W`;
      else status = "Parada";
    }
    $(".status").textContent = status;

    this._renderTemperature($);
    this._renderPh($);
    this._renderHours($);
    this._renderPlan($);
    this._renderSurplus($);
    for (const key of ["pump", "light", "robot"]) this._renderButton($, key);
    $(".actions").hidden = !(c.pump || c.light || c.robot);
    $(".main").hidden = !(c.temperature || c.hours);
  }

  _renderTemperature($) {
    const box = $(".temp");
    box.hidden = !this._config.temperature;
    if (box.hidden) return;
    const value = this._number("temperature");
    const state = this._state("temperature");
    const age = state ? Date.now() - new Date(state.last_updated).getTime() : 0;
    const stale = value !== null && age > this._config.stale_hours * 3600000;
    box.classList.toggle("stale", stale);
    const unit = state?.attributes?.unit_of_measurement ?? "°C";
    $(".temp b").textContent = value === null ? "—" : `${this._format(value, 1)} ${unit}`;
    $(".temp span").textContent =
      value === null ? "Temperatura sin datos" : stale ? `Sin cambios desde hace ${this._age(age)}` : "Temperatura del agua";
  }

  _renderPh($) {
    const c = this._config;
    $(".ph").hidden = !c.ph;
    if (!c.ph) return;
    const value = this._number("ph");
    const pos = (n) => ((clamp(n, PH_LOW, PH_HIGH) - PH_LOW) / (PH_HIGH - PH_LOW)) * 100;
    let note = "Correcto";
    if (value === null) note = "Sin datos";
    else if (value < PH_LOW || value > PH_HIGH) note = "Lectura dudosa, compruébala";
    else if (value < c.ph_min) note = "Bajo";
    else if (value > c.ph_max) note = "Alto";
    $(".ph").classList.toggle("off", note !== "Correcto");
    $(".ph b").textContent = value === null ? "pH —" : `pH ${this._format(value, 2)}`;
    $(".ph .note").textContent = note;
    $(".zone").style.left = `${pos(c.ph_min)}%`;
    $(".zone").style.width = `${pos(c.ph_max) - pos(c.ph_min)}%`;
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

  _renderPlan($) {
    const c = this._config;
    const kwh = this._number("energy");
    const energy = c.energy && kwh !== null ? `${this._format(kwh, 1)} kWh hoy` : "";
    let when = "";
    let alert = false;
    const state = this._state("pump")?.state;
    if (c.windows.length && (state === "on" || state === "off")) {
      const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const now = this._minutesNow();
      const current = c.windows.find(({ start, end }) => (start < end ? now >= start && now < end : now >= start || now < end));
      if (current && state === "on") when = `Para a las ${clock(current.end)}`;
      else if (current) {
        when = `Parado en su horario (${clock(current.start)}–${clock(current.end)})`;
        alert = true;
      } else if (state === "on") when = "En marcha fuera de horario";
      else {
        const wait = ({ start }) => (start - now + 1440) % 1440;
        const next = c.windows.reduce((a, b) => (wait(b) < wait(a) ? b : a));
        when = `Arranca ${next.start < now ? "mañana " : ""}a las ${clock(next.start)}`;
      }
    }
    $(".when").textContent = when;
    $(".when").classList.toggle("alert", alert);
    $(".energy").textContent = energy;
    $(".plan").hidden = !(when || energy);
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
    $(".hours b").textContent = value === null ? "—" : `${this._format(value, 1)} h`;
    $(".hours .note").textContent = value === null ? "sin datos" : `de ${this._format(c.target_hours, 1)} h`;
    $(".hours .label").textContent = value !== null && value >= c.target_hours ? "Completado" : "Depurado hoy";
    const done = value === null ? 0 : clamp(value / c.target_hours, 0, 1);
    $(".arc").style.strokeDashoffset = RING * (1 - done);
    $(".arc").style.opacity = done ? 1 : 0;
  }

  _renderButton($, key) {
    const button = $(`.actions .${key}`);
    button.hidden = !this._config[key];
    if (button.hidden) return;
    const state = this._state(key)?.state;
    const on = this._isOn(key);
    const asking = key === "pump" && this._asking;
    button.disabled = !state || state === "unavailable";
    button.classList.toggle("on", on && !asking);
    button.classList.toggle("ask", asking);
    button.setAttribute("aria-pressed", String(on));
    const words = key === "light" ? ["Encendida", "Apagada"] : key === "robot" ? ["Limpiando", "Parado"] : ["Encendido", "Apagado"];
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
