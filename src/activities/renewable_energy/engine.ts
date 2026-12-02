// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/renewable_energy (RenewableEnergy,
// Hydro, Wind and Solar .qml): the producers (dam, wind farm, solar panels)
// and their transformers, the step-down transformer and the consumers
// (Tux's house, then the small and big parts of the town), which switch
// off when more is consumed than produced. Times follow upstream's
// animations and its 100 ms timer.

export const LEVELS = 3;
export const SUN_MS = 5000;
export const VAPOR_MS = 5200;
export const CLOUD_MS = 15000;
export const RAIN_MS = 10000;
export const BOAT_MS = 15000;
export const WIND_MS = 30000;
export const POWER = { dam: 1000, wind: 1500, solar: 1000, tux: 100, small: 1000, big: 2000 };

export type Consumer = "tux" | "small" | "big";

const inOutQuad = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export class Grid {
  time = 0;
  level = 0;
  sunUp = true;
  vaporRuns = 0;
  vaporUntil = 0;
  cloudUp = false;
  cloudSince = 0;
  rain = false;
  rainUntil = 0;
  river = 0;
  dam = false;
  stepUp = false;
  windBlowing = false;
  windUntil = 0;
  windTransformer = false;
  solarPanel = false;
  solarTransformer = false;
  stepDown = false;
  on: Record<Consumer, boolean> = { tux: false, small: false, big: false };
  tuxHome = false;
  boatSailing = false;
  boatUntil = 0;
  /** set when consumers were switched off for lack of power */
  overload = false;
  private acc = 0;
  private lastIn = 0;

  // -------------------------------------------------------------- powers
  get damPower() {
    return this.dam && this.river > 0.1 ? POWER.dam : 0;
  }
  get hydroPower() {
    return this.stepUp && this.damPower ? this.damPower : 0;
  }
  get turbinePower() {
    return this.level > 0 && this.windBlowing ? POWER.wind : 0;
  }
  get windPower() {
    return this.level > 0 && this.windTransformer ? this.turbinePower : 0;
  }
  get panelPower() {
    return this.level > 1 && this.solarPanel && this.sunUp ? POWER.solar : 0;
  }
  get solarPower() {
    return this.level > 1 && this.solarTransformer ? this.panelPower : 0;
  }
  get powerIn() {
    return this.stepDown ? this.hydroPower + this.windPower + this.solarPower : 0;
  }
  consumed(c: Consumer) {
    return this.on[c] ? POWER[c] : 0;
  }
  get powerOut() {
    return this.stepDown ? this.consumed("tux") + this.consumed("small") + this.consumed("big") : 0;
  }
  /** cloud's growth, 0 … 1 (15 s, InOutQuad) */
  get cloudSize() {
    return this.cloudUp ? inOutQuad(Math.min(1, (this.time - this.cloudSince) / CLOUD_MS)) : 0;
  }

  // ------------------------------------------------------------- actions
  /** IntroMessage done: Tux's boat sails home, and the sun sets. */
  start() {
    this.boatSailing = true;
    this.boatUntil = this.time + BOAT_MS;
    this.sunUp = false;
  }

  clickSun(): boolean {
    if (this.cloudUp || this.sunUp) return false;
    this.sunUp = true;
    this.vaporRuns = 2;
    this.vaporUntil = this.time + VAPOR_MS;
    this.cloudUp = true;
    this.cloudSince = this.time;
    this.check();
    return true;
  }

  get cloudClickable() {
    return this.cloudUp && this.cloudSize > 0.8 && !this.rain;
  }

  clickCloud(): boolean {
    if (!this.cloudClickable) return false;
    this.sunUp = false;
    this.rain = true;
    this.rainUntil = this.time + RAIN_MS;
    this.check();
    return true;
  }

  clickDam(): boolean {
    if (this.river <= 0) return false;
    this.dam = !this.dam;
    this.check();
    return true;
  }

  toggle(part: "stepUp" | "windTransformer" | "solarPanel" | "solarTransformer" | "stepDown") {
    this[part] = !this[part];
    this.check();
  }

  clickWind() {
    if (this.level < 1) return;
    this.windBlowing = true;
    this.windUntil = this.time + WIND_MS;
    this.check();
  }

  /** A consumer's switch: on only when enough power is left. Returns true on a win. */
  clickSwitch(c: Consumer): boolean {
    if (c === "tux" && !this.tuxHome) return false;
    if (this.powerIn - this.powerOut >= POWER[c]) this.on[c] = !this.on[c];
    else this.on[c] = false;
    return this.won;
  }

  get won() {
    const { tux, small, big } = this.on;
    return this.level === 0 ? tux : this.level === 1 ? tux && small : tux && small && big;
  }

  /** initLevel (reload): everything off, Tux at home. */
  reset() {
    this.on = { tux: false, small: false, big: false };
    this.stepDown = false;
    this.boatSailing = false;
    this.tuxHome = true;
    this.dam = false;
    this.river = 0;
    this.sunUp = false;
    this.vaporRuns = 0;
    this.rain = false;
    this.cloudUp = false;
    this.stepUp = false;
    this.windBlowing = false;
    this.windTransformer = false;
    this.solarPanel = false;
    this.solarTransformer = false;
    this.lastIn = 0;
  }

  /** checkPower: when production drops, the biggest consumers go off first. */
  private check() {
    const pin = this.powerIn;
    if (pin === this.lastIn) return;
    this.lastIn = pin;
    const over = () => this.powerOut > pin;
    if (over() && this.on.big) {
      this.on.big = false;
      if (pin) this.overload = true;
    }
    if (!this.stepDown || (over() && this.on.small)) {
      if (this.on.small && pin) this.overload = true;
      this.on.small = false;
    }
    if (!this.stepDown || (over() && this.on.tux)) {
      if (this.on.tux && pin) this.overload = true;
      this.on.tux = false;
    }
  }

  advance(ms: number) {
    const end = this.time + ms;
    while (this.time < end) {
      const step = Math.min(end - this.time, 100 - this.acc);
      this.time += step;
      this.acc += step;
      this.events();
      if (this.acc >= 100) {
        this.acc = 0;
        this.tick();
      }
      this.check();
    }
  }

  private events() {
    if (this.vaporRuns && this.time >= this.vaporUntil) {
      this.vaporRuns--;
      if (this.vaporRuns) this.vaporUntil = this.time + VAPOR_MS;
    }
    if (this.rain && this.time >= this.rainUntil) {
      this.rain = false;
      this.cloudUp = false;
    }
    if (this.windBlowing && this.time >= this.windUntil) this.windBlowing = false;
    if (this.boatSailing && this.time >= this.boatUntil) {
      this.boatSailing = false;
      this.tuxHome = true;
    }
  }

  /** Hydro's 100 ms timer. */
  private tick() {
    if (this.rain && this.river < 1) this.river = Math.min(1, this.river + 0.01);
    else if (this.river > 0) this.river = Math.max(0, this.river - (this.damPower > 0 ? 0.001 : 0.0005));
    else this.dam = false;
  }
}
