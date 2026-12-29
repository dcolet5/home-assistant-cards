/* home-assistant-cards · piscina-card
 * Tarjeta de piscina para Home Assistant. Sin dependencias ni compilación.
 */
const VERSION = "1.1.0";

const DEFAULTS = {
  name: "Piscina",
  ph_min: 7.2,
  ph_max: 7.6,
  target_hours: 8,
  stale_hours: 6,
  confirm_pump: true,
  surplus_min: 1500,
  duck: true,
};

// Escala visible de la barra de pH. Fuera de ella la lectura se da por dudosa.
const PH_LOW = 6.4;
const PH_HIGH = 8.4;
const CONFIRM_MS = 4000;
const TREND_DAYS = 7;
const TREND_REFRESH_MS = 30 * 60000;

const WAVE =
  "M0 12 Q 50 0 100 12 T 200 12 T 300 12 T 400 12 T 500 12 T 600 12 T 700 12 T 800 12 V40 H0Z";

const ICONS = {
  pump: '<circle cx="12" cy="12" r="9"/><path d="M12 12c0-4 1-6 3.500-6.500M12 12c3.500 2 4.700 3.900 3.900 6.300M12 12c-3.500 2-5.700 1.900-7.400.2"/><circle cx="12" cy="12" r="1.400"/>',
  light: '<path d="M9 17.500c0-2.500-3-4-3-7.500a6 6 0 0 1 12 0c0 3.500-3 5-3 7.500zM10 21h4"/>',
  robot: '<rect x="4" y="9" width="16" height="8" rx="3"/><circle cx="7.500" cy="19" r="1.800"/><circle cx="16.500" cy="19" r="1.800"/><path d="M9 13h6M12 9V5M9.500 5h5"/>',
};

const DUCK = `<svg class="duck" viewBox="0 0 48 40" aria-hidden="true">
  <path d="M5 21c5 3 9 2 13 0 4-2 6-5 6-9a9 9 0 1 1 17 4c-1 3-2 4-2 7 0 9-7 14-17 14C11 37 4 31 5 21z" fill="#ffc928"/>
  <path d="M15 25c5-3 11-3 15 0-2 5-11 6-15 0z" fill="#e9a60c"/>
  <path d="M40 10c4 0 6 1 7 3-2 2-5 2-8 1z" fill="#f0702a"/><circle cx="35" cy="9" r="1.800" fill="#22303a"/></svg>`;
const ROBOT = `<svg class="crawler" viewBox="0 0 44 30" aria-hidden="true">
  <path d="M12 12C12 3 32 3 32 12" fill="none" stroke="#f2f6f8" stroke-width="2.500"/>
  <rect x="8" y="10" width="28" height="12" rx="4" fill="#2fb8d6"/><rect x="15" y="13" width="14" height="4" rx="2" fill="#f2f6f8"/>
  <rect x="3" y="18" width="38" height="11" rx="5.500" fill="#1d2930"/><path d="M9 23.500h26" stroke="#8fa3ae" stroke-width="4" stroke-dasharray="3 3.500"/></svg>`;

const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const STYLE = `
  :host { display: block; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--primary-color, #0b84b5); outline-offset: 2px; border-radius: 8px; }
  button:disabled { cursor: not-allowed; opacity: .5; }

  .scene { position: relative; height: 196px; overflow: hidden; isolation: isolate;
    background: linear-gradient(#cfeaf6, #eaf6fa); color: #0a3550; }
  .night .scene { background: linear-gradient(#0a1428, #17365a); color: #eaf5fb; }
  .head { position: absolute; inset: 14px 18px auto; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .name { font-size: 18px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status { font-size: 14px; white-space: nowrap; }

  .orb { position: absolute; z-index: -2; left: 38%; top: 36px; width: 40px; height: 40px; border-radius: 50%; background: #ffcf4a; box-shadow: 0 0 26px #ffd76a; }
  .night .orb { background: #eef3f7; box-shadow: 0 0 22px #b9cfe066; }
  .duck { position: absolute; left: 60%; top: -20px; width: 40px; transform-origin: 50% 90%; animation: bob 4s ease-in-out infinite; }
  .night .duck { filter: brightness(.75); }
  .pumping .duck { animation-duration: 2s; }
  @keyframes bob { 0%, 100% { transform: translateY(0) rotate(-4deg); } 50% { transform: translateY(5px) rotate(5deg); } }
  .crawler { display: none; position: absolute; bottom: 4px; left: 64%; width: 40px; }
  .cleaning .crawler { display: block; animation: crawl 12s ease-in-out infinite alternate; }
  @keyframes crawl { to { left: calc(100% - 52px); } }

  .water { position: absolute; inset: 62px 0 0; z-index: -1; }
  .body { position: absolute; inset: 23px 0 0; background: linear-gradient(#0d759c, #053a5c); }
  .night .body { background: linear-gradient(#0a4f75, #03233d); }
  .wave { position: absolute; top: 0; left: 0; width: 200%; height: 40px; animation: drift 16s linear infinite; }
  .wave path { fill: #0d759c; }
  .night .wave path { fill: #0a4f75; }
  .wave.back { top: -6px; opacity: .45; animation-duration: 24s; animation-direction: reverse; }
  .pumping .wave { animation-duration: 6s; }
  .pumping .wave.back { animation-duration: 9s; }
  @keyframes drift { to { transform: translateX(-50%); } }

  .glow { position: absolute; inset: 23px 0 0; opacity: 0; transition: opacity .8s;
    background: radial-gradient(ellipse 60% 95% at 82% 100%, #7ff5e6cc, #29c4d055 50%, transparent 75%); }
  .lit .glow { opacity: 1; }

  .bubbles { display: none; }
  .pumping .bubbles { display: block; }
  .bubbles i { position: absolute; bottom: -10px; width: 7px; height: 7px; border-radius: 50%; border: 1.500px solid #ffffff99; animation: rise 4.500s ease-in infinite; }
  .bubbles i:nth-child(1) { left: 58%; }
  .bubbles i:nth-child(2) { left: 66%; width: 4px; height: 4px; animation-delay: 1.300s; }
  .bubbles i:nth-child(3) { left: 74%; animation-delay: 2.200s; }
  .bubbles i:nth-child(4) { left: 82%; width: 5px; height: 5px; animation-delay: .6s; }
  .bubbles i:nth-child(5) { left: 90%; width: 4px; height: 4px; animation-delay: 3.100s; }
  @keyframes rise { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(-8px, -115px); opacity: 0; } }

  .temp { position: absolute; left: 18px; bottom: 14px; color: #fff; }
  .temp b { display: block; font-size: 48px; line-height: 1; font-weight: 600; font-variant-numeric: tabular-nums; }
  .temp span { display: block; margin-top: 6px; font-size: 14px; }
  .temp.stale b { opacity: .6; }

  .info { padding: 16px 18px 18px; display: grid; gap: 16px; color: var(--primary-text-color); }
  .metric { display: block; width: 100%; }
  .line { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: 14px; }
  .line b { font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; margin-right: 6px; }
  .note { white-space: nowrap; color: var(--secondary-text-color); text-align: right; }
  .track { position: relative; height: 8px; margin-top: 8px; border-radius: 4px; background: var(--divider-color, #d8dee2); }
  .zone, .fill { position: absolute; top: 0; bottom: 0; border-radius: 4px; }
  .zone { background: #2a9d74; }
  .fill { left: 0; background: #0d84b0; transition: width .6s; }
  .pin { position: absolute; top: -4px; width: 4px; height: 16px; margin-left: -2px; border-radius: 2px;
    background: var(--primary-text-color); box-shadow: 0 0 0 2px var(--ha-card-background, var(--card-background-color, #fff)); transition: left .6s; }

  .trend { display: block; width: 100%; height: 34px; margin-top: 10px; overflow: visible; }
  .trend rect { fill: #2a9d74; opacity: .16; }
  .trend path { fill: none; stroke: var(--primary-text-color); stroke-width: 1.800; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
  .caption { display: flex; justify-content: space-between; margin-top: 4px; font-size: 12px; color: var(--secondary-text-color); }
  .plan { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; font-size: 14px; }
  .plan .alert { font-weight: 600; }
  .sunny { padding: 10px 12px; border-radius: 12px; font-size: 14px; background: #ffd45e; color: #3a2a00; }

  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .actions button { flex: 1 1 78px; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 6px;
    border-radius: 12px; font-size: 14px; font-weight: 500; background: var(--secondary-background-color, #eef2f4); }
  .actions svg { width: 20px; height: 20px; flex: none; }
  .actions .on { background: #0b6f96; color: #fff; }
  .actions .ask { background: #a8480b; color: #fff; }
  .actions .on.pump svg { animation: spin 2.500s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  [hidden] { display: none !important; }

  @media (prefers-reduced-motion: reduce) {
    .wave, .bubbles i, .actions .on.pump svg, .duck, .cleaning .crawler { animation: none; }
    .bubbles i { opacity: .7; transform: translateY(-50px); }
  }
`;

const TEMPLATE = `
  <style>${STYLE}</style>
  <ha-card>
    <div class="root">
      <div class="scene">
        <div class="orb"></div>
        <div class="water">
          <svg class="wave back" viewBox="0 0 800 40" preserveAspectRatio="none" aria-hidden="true"><path d="${WAVE}"/></svg>
          ${DUCK}
          <svg class="wave" viewBox="0 0 800 40" preserveAspectRatio="none" aria-hidden="true"><path d="${WAVE}"/></svg>
          <div class="body"></div><div class="glow"></div>
          <div class="bubbles"><i></i><i></i><i></i><i></i><i></i></div>
          ${ROBOT}
        </div>
        <div class="head"><div class="name"></div><div class="status"></div></div>
        <button class="temp" data-info="temperature"><b></b><span></span></button>
      </div>
      <div class="info">
        <button class="metric ph" data-info="ph">
          <div class="line"><span><b></b>pH</span><span class="note"></span></div>
          <div class="track"><div class="zone"></div><div class="pin"></div></div>
          <div class="history" hidden>
            <svg class="trend" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><rect x="0" width="100"/><path/></svg>
            <div class="caption"><span>Últimos ${TREND_DAYS} días</span><span class="range"></span></div>
          </div>
        </button>
        <button class="metric hours" data-info="hours">
          <div class="line"><span><b></b>depurados hoy</span><span class="note"></span></div>
          <div class="track"><div class="fill"></div></div>
        </button>
        <div class="plan"><span class="when"></span><span class="energy"></span></div>
        <div class="sunny" hidden></div>
        <div class="actions">
          <button class="pump" data-toggle="pump">${icon("pump")}<span></span></button>
          <button class="light" data-toggle="light">${icon("light")}<span></span></button>
          <button class="robot" data-toggle="robot">${icon("robot")}<span></span></button>
        </div>
      </div>
    </div>
  </ha-card>
`;

const LABELS = { pump: "Motor", light: "Luz", robot: "Robot" };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

class PiscinaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = TEMPLATE;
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
    if (this._config?.ph !== merged.ph) {
      this._trend = null;
      this._trendAt = 0;
    }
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

  getCardSize() { return 6; }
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
      schedule: "Horario del motor, p. ej. 11:30-13:30", surplus_min: "Avisar con un excedente desde (W)", duck: "Patito",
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
        { name: "duck", selector: { boolean: {} } },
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
    $(".root").classList.toggle("lit", this._isOn("light"));
    $(".root").classList.toggle("night", this._hass.states["sun.sun"]?.state === "below_horizon");
    $(".root").classList.toggle("cleaning", this._isOn("robot"));
    $(".duck").style.display = c.duck ? "" : "none";
    $(".name").textContent = c.name;

    // Con el motor parado algunos enchufes conservan el último consumo: no se muestra.
    const watts = this._number("power");
    const pump = this._state("pump");
    let status = "";
    if (c.pump) {
      if (!pump || pump.state === "unavailable" || pump.state === "unknown") status = "Motor sin conexión";
      else if (pumping) status = watts === null ? "Depurando" : `Depurando · ${this._format(watts, 0)} W`;
      else status = "En reposo";
    }
    $(".status").textContent = status;

    this._renderTemperature($);
    this._renderPh($);
    this._renderHours($);
    this._renderPlan($);
    this._renderSurplus($);
    this._loadTrend();
    for (const key of ["pump", "light", "robot"]) this._renderButton($, key);
    $(".actions").hidden = !(c.pump || c.light || c.robot);
    $(".info").hidden = !(c.ph || c.energy || c.schedule || c.hours || c.pump || c.light || c.robot);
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
      value === null ? "Temperatura sin datos" : stale ? `⚠ Sin cambios desde hace ${this._age(age)}` : "Temperatura del agua";
  }

  _renderPh($) {
    const c = this._config;
    $(".ph").hidden = !c.ph;
    if (!c.ph) return;
    const value = this._number("ph");
    const pos = (n) => ((clamp(n, PH_LOW, PH_HIGH) - PH_LOW) / (PH_HIGH - PH_LOW)) * 100;
    let note = `Ideal ${this._format(c.ph_min, 1)}–${this._format(c.ph_max, 1)}`;
    if (value === null) note = "Sin datos";
    else if (value < PH_LOW || value > PH_HIGH) note = "Lectura dudosa, compruébala";
    else if (value < c.ph_min) note = `Bajo · ${note.toLowerCase()}`;
    else if (value > c.ph_max) note = `Alto · ${note.toLowerCase()}`;
    else note = "En su punto";
    $(".ph b").textContent = value === null ? "—" : this._format(value, 2);
    $(".ph .note").textContent = note;
    $(".zone").style.left = `${pos(c.ph_min)}%`;
    $(".zone").style.width = `${pos(c.ph_max) - pos(c.ph_min)}%`;
    $(".pin").hidden = value === null;
    if (value !== null) $(".pin").style.left = `${pos(value)}%`;
  }

  async _loadTrend() {
    const id = this._config.ph;
    if (!id || !this._hass.callWS || !this.isConnected || Date.now() - (this._trendAt || 0) < TREND_REFRESH_MS) return;
    this._trendAt = Date.now();
    const start = Date.now() - TREND_DAYS * 86400000;
    let rows;
    try {
      const result = await this._hass.callWS({
        type: "history/history_during_period", entity_ids: [id],
        start_time: new Date(start).toISOString(), end_time: new Date().toISOString(),
        minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      rows = result?.[id] ?? [];
    } catch (err) {
      console.warn("piscina-card: no se ha podido leer el historial de pH", err);
      return;
    }
    if (this._config.ph !== id) return;
    // Las lecturas imposibles no entran: aplastarían el resto de la gráfica.
    this._trend = rows
      .map((row) => ({ x: clamp(((row.lu ?? row.lc) * 1000 - start) / (TREND_DAYS * 864000), 0, 100), v: parseFloat(row.s) }))
      .filter((p) => p.v >= PH_LOW && p.v <= PH_HIGH);
    this._renderTrend();
  }

  _renderTrend() {
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    const c = this._config;
    const points = this._trend ?? [];
    $(".history").hidden = points.length < 2;
    if (points.length < 2) return;
    const values = points.map((p) => p.v);
    const [min, max] = [Math.min(...values), Math.max(...values)];
    const [lo, hi] = [Math.min(min, c.ph_min) - 0.05, Math.max(max, c.ph_max) + 0.05];
    const y = (v) => (34 - ((v - lo) / (hi - lo)) * 34).toFixed(2);
    // Escalonada: cada lectura vale hasta la siguiente.
    const path = points.map((p, i) => (i ? `H${p.x.toFixed(2)}V${y(p.v)}` : `M${p.x.toFixed(2)} ${y(p.v)}`)).join("");
    $(".trend path").setAttribute("d", `${path}H100`);
    $(".trend rect").setAttribute("y", y(c.ph_max));
    $(".trend rect").setAttribute("height", (y(c.ph_min) - y(c.ph_max)).toFixed(2));
    $(".range").textContent = `Entre ${this._format(min, 2)} y ${this._format(max, 2)}`;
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
    if (good) $(".sunny").textContent = `Sobran ${this._format(watts, 0)} W de sol: aprovecha y depura`;
  }

  _renderHours($) {
    const c = this._config;
    $(".hours").hidden = !c.hours;
    if (!c.hours) return;
    const value = this._number("hours");
    $(".hours b").textContent = value === null ? "—" : `${this._format(value, 1)} h`;
    $(".hours .note").textContent =
      value === null ? "Sin datos" : value >= c.target_hours ? "Objetivo cumplido" : `Objetivo ${this._format(c.target_hours, 1)} h`;
    $(".fill").style.width = `${value === null ? 0 : clamp((value / c.target_hours) * 100, 0, 100)}%`;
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
    button.querySelector("span").textContent = asking ? (on ? "¿Apagar?" : "¿Encender?") : LABELS[key];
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
    description: "Agua animada, temperatura, pH, horas de depuradora y mandos.",
    documentationURL: "https://github.com/dcolet5/home-assistant-cards",
  });
  console.info(`piscina-card ${VERSION}`);
}
