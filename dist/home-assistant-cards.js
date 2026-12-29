/* home-assistant-cards · piscina-card
 * Tarjeta de piscina para Home Assistant. Sin dependencias ni compilación.
 */
const VERSION = "3.0.0";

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
const ICONS = {
  pump: '<path d="M12 3.500v8M7 6.500a7.500 7.500 0 1 0 10 0"/>',
  light: '<path d="M9 17.500c0-2.500-3-4-3-7.500a6 6 0 0 1 12 0c0 3.500-3 5-3 7.500zM10 21h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  robot: '<rect x="4" y="9" width="16" height="8" rx="3"/><circle cx="7.500" cy="19" r="1.800"/><circle cx="16.500" cy="19" r="1.800"/><path d="M9 13h6M12 9V5M9.500 5h5"/>',
};

const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const STYLE = `
  :host { display: block; container-type: inline-size; --accent: var(--primary-color, #0b84b5); --muted: var(--secondary-text-color);
    --surface: var(--ha-card-background, var(--card-background-color, #fff)); --soft: var(--secondary-background-color, #eef2f4);
    --good: #2a9d74; --warn: #c2570c; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; border-radius: 10px; }
  button:disabled { cursor: not-allowed; opacity: .5; }
  svg { display: block; width: 22px; height: 22px; }
  .root { color: var(--primary-text-color); font-size: 14px; line-height: 1.350; }

  /* El color de esta zona es el estado: lleno en marcha, neutro parada. */
  .hero { --dim: var(--muted); --rail: var(--divider-color, #d8dee2); padding: 18px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px;
    background: var(--soft); transition: background-color .6s, color .6s; }
  .pumping .hero { --dim: #ffffffd9; --rail: #ffffff3d; background: color-mix(in srgb, var(--accent) 58%, #04202f); color: #fff; }

  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .head > div { min-width: 0; }
  .name { font-size: 18px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status { margin-top: 2px; color: var(--dim); }
  .status.alert { color: inherit; font-weight: 600; }
  .pump { flex: none; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center;
    background: var(--surface); transition: background-color .3s, color .3s; }
  .pump:focus-visible { border-radius: 50%; }
  .pump svg { width: 24px; height: 24px; }
  .pump.on { background: #fff; color: color-mix(in srgb, var(--accent) 58%, #04202f); }
  .pump.ask { background: var(--warn); color: #fff; }

  .main { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; }
  .temp b { display: flex; align-items: flex-start; font-weight: 500; line-height: 1; }
  .temp .num { font-size: 60px; line-height: .9; letter-spacing: -.035em; font-variant-numeric: tabular-nums; }
  .temp .unit { font-size: 20px; margin-left: 5px; }
  .temp .sub { display: block; margin-top: 10px; color: var(--dim); }
  .temp.stale .num, .temp.stale .unit { opacity: .55; }
  .temp.stale .sub { color: inherit; }
  .use { text-align: right; white-space: nowrap; margin-left: auto; }
  .use b { display: block; font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .use span { color: var(--dim); }

  .hours { display: block; width: 100%; }
  .line { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .line b { font-weight: 600; font-variant-numeric: tabular-nums; }
  .hours .note { color: var(--dim); white-space: nowrap; }
  .rail { height: 10px; margin-top: 8px; border-radius: 5px; background: var(--rail); overflow: hidden; }
  .fill { height: 100%; border-radius: 5px; background-color: var(--accent); transition: width .8s ease-out; }
  .pumping .fill { background: linear-gradient(90deg, #fff 35%, color-mix(in srgb, var(--accent) 45%, #fff) 50%, #fff 65%) 100% 0 / 300% 100%; animation: flow 3s linear infinite; }
  @keyframes flow { from { background-position: 100% 0; } to { background-position: 0 0; } }

  .rest { padding: 18px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .sunny { display: flex; align-items: center; gap: 8px; font-weight: 500; }
  .sunny svg { flex: none; color: #d18a00; }

  .ph { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 20px; width: 100%; }
  .ph b { display: block; font-size: 22px; line-height: 1.200; font-weight: 600; font-variant-numeric: tabular-nums; }
  .ph .note { color: var(--muted); }
  .ph.off .note { color: inherit; font-weight: 600; }
  .scale { padding-top: 6px; }
  .track { position: relative; height: 6px; margin: 0 8px; border-radius: 3px; background: var(--divider-color, #d8dee2); }
  .zone { position: absolute; top: 0; bottom: 0; border-radius: 3px; background: var(--good); }
  .pin { position: absolute; top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; box-sizing: border-box;
    background: var(--good); border: 3px solid var(--surface); box-shadow: 0 1px 4px #0005; transition: left .8s ease-out; }
  .off .pin { background: var(--warn); }
  .limits { position: relative; height: 16px; margin: 8px 8px 0; font-size: 12px; color: var(--muted); }
  .limits span { position: absolute; transform: translateX(-50%); }

  .actions { display: flex; gap: 10px; }
  .actions button > span { min-width: 0; }
  .actions button { flex: 1 1 0; min-width: 0; padding: 10px; display: flex; align-items: center; gap: 10px; border-radius: 16px; background: var(--soft); }
  .actions svg { box-sizing: border-box; flex: none; width: 40px; height: 40px; padding: 9px; border-radius: 50%; background: var(--surface); transition: background-color .3s, color .3s; }
  .actions .title { display: block; font-weight: 600; }
  .actions .state { display: block; font-size: 13px; line-height: 1.250; color: var(--muted); }
  .actions .robot.on svg { background: color-mix(in srgb, var(--accent) 58%, #04202f); color: #fff; }
  .actions .light.on svg { background: #ffc83d; color: #3a2a00; }
  [hidden] { display: none !important; }

  @container (max-width: 340px) {
    .hero, .rest { padding: 16px; }
    .temp .num { font-size: 48px; }
    .ph { gap: 12px; }
    .actions button { padding: 8px; gap: 8px; }
    .actions svg { width: 34px; height: 34px; padding: 7px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pumping .fill { animation: none; background: #fff; }
    .fill, .pin, .hero { transition: none; }
  }
`;

const action = (key) => `<button class="${key}" data-toggle="${key}">${icon(key)}<span><span class="title">${LABELS[key]}</span><span class="state"></span></span></button>`;

const TEMPLATE = () => `
  <style>${STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="hero">
        <div class="head">
          <div><div class="name"></div><div class="status" aria-live="polite"></div></div>
          <button class="pump" data-toggle="pump">${icon("pump")}</button>
        </div>
        <div class="main">
          <button class="temp" data-info="temperature"><b><span class="num"></span><span class="unit"></span></b><span class="sub"></span></button>
          <div class="use"><b></b><span></span></div>
        </div>
        <button class="hours" data-info="hours">
          <div class="line"><b></b><span class="note"></span></div>
          <div class="rail"><div class="fill"></div></div>
        </button>
      </div>
      <div class="rest">
        <div class="sunny" hidden>${icon("sun")}<span></span></div>
        <button class="ph" data-info="ph">
          <span><b></b><span class="note"></span></span>
          <div class="scale">
            <div class="track"><div class="zone"></div><div class="pin"></div></div>
            <div class="limits"><span class="min"></span><span class="max"></span></div>
          </div>
        </button>
        <div class="actions">${["light", "robot"].map(action).join("")}</div>
      </div>
    </div>
  </ha-card>
`;

const LABELS = { light: "Luz", robot: "Robot" };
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

    this._renderTemperature($);
    this._renderPh($);
    this._renderHours($);
    this._renderPump($);
    this._renderUse($);
    this._renderSurplus($);
    for (const key of ["light", "robot"]) this._renderButton($, key);
    $(".actions").hidden = !(c.light || c.robot);
    $(".main").hidden = $(".temp").hidden && $(".use").hidden;
    $(".rest").hidden = $(".sunny").hidden && $(".ph").hidden && $(".actions").hidden;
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
    else if (value < PH_LOW || value > PH_HIGH) note = "Lectura dudosa";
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

  _renderPump($) {
    const c = this._config;
    const button = $(".pump");
    button.hidden = !c.pump;
    $(".status").hidden = !c.pump;
    if (!c.pump) return;
    const state = this._state("pump")?.state;
    const on = state === "on";
    const known = on || state === "off";
    if (!known) this._asking = false;
    const { text, alert } = this._asking
      ? { text: `Toca otra vez para ${on ? "apagar" : "encender"}`, alert: true }
      : known ? this._pumpStatus(on) : { text: "Motor sin conexión", alert: true };
    $(".status").textContent = text;
    $(".status").classList.toggle("alert", alert);
    button.disabled = !known;
    button.classList.toggle("on", on && !this._asking);
    button.classList.toggle("ask", Boolean(this._asking));
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", on ? "Apagar el motor" : "Encender el motor");
  }

  _pumpStatus(on) {
    const windows = this._config.windows;
    if (!windows.length) return { text: on ? "En marcha" : "Parada", alert: false };
    const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const now = this._minutesNow();
    const current = windows.find(({ start, end }) => (start < end ? now >= start && now < end : now >= start || now < end));
    if (current && on) return { text: `En marcha hasta las ${clock(current.end)}`, alert: false };
    if (current) return { text: "Parada en su horario", alert: true };
    if (on) return { text: "En marcha fuera de horario", alert: false };
    const wait = ({ start }) => (start - now + 1440) % 1440;
    const next = windows.reduce((a, b) => (wait(b) < wait(a) ? b : a));
    return { text: `Arranca ${next.start < now ? "mañana " : ""}a las ${clock(next.start)}`, alert: false };
  }

  _renderUse($) {
    // Con el motor parado algunos enchufes conservan el último consumo: no se muestra.
    const watts = this._isOn("pump") ? this._number("power") : null;
    const kwh = this._number("energy");
    $(".use b").textContent = watts === null ? "" : `${this._format(watts, 0)} W`;
    $(".use span").textContent = kwh === null ? "" : `${this._format(kwh, 1)} kWh hoy`;
    $(".use").hidden = watts === null && kwh === null;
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
    $(".hours b").textContent = value === null ? "Horas sin datos" : `${this._format(value, 1)} h depuradas hoy`;
    $(".hours .note").textContent = value !== null && value >= c.target_hours ? "Completado" : `de ${this._format(c.target_hours, 1)} h`;
    $(".fill").style.width = `${value === null ? 0 : clamp((value / c.target_hours) * 100, 0, 100)}%`;
  }

  _renderButton($, key) {
    const button = $(`.actions .${key}`);
    button.hidden = !this._config[key];
    if (button.hidden) return;
    const state = this._state(key)?.state;
    const on = this._isOn(key);
    button.disabled = !state || state === "unavailable";
    button.classList.toggle("on", on);
    button.setAttribute("aria-pressed", String(on));
    const words = key === "light" ? ["Encendida", "Apagada"] : ["Limpiando", "Parado"];
    button.querySelector(".state").textContent = button.disabled ? "Sin conexión" : words[on ? 0 : 1];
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
