// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/watercycle/Watercycle.qml: the
// sun, the evaporation, the cloud and its rain, the river and reservoirs,
// the pump and water tower, the sewage plant and Tux's shower, with the
// timings of upstream's animations and its 100 ms timer.

export type InfoKey = "none" | "start" | "sun" | "cloud" | "rain" | "tower" | "shower" | "done";

export const SUN_MS = 5000;
export const VAPOR_MS = 5200;
export const CLOUD_MS = 15000;
export const RAIN_MS = 10000;
export const BOAT_MS = 15000;

export class Cycle {
  time = 0;
  info: InfoKey = "start";
  sunUp = false;
  /** the vapor rises twice, then the info asks to click the cloud */
  vaporRuns = 0;
  vaporUntil = 0;
  cloudUp = false;
  cloudSince = 0;
  rain = false;
  rainUntil = 0;
  river = 0;
  tower = 0;
  pump = false;
  sewage = false;
  shower = false;
  boatParked = false;
  boatLeaving = false;
  boatUntil = 0;
  cycleDone = false;
  private acc = 0;

  /** IntroMessage done (or reload): Tux's boat sails home. */
  startBoat() {
    this.boatLeaving = true;
    this.boatParked = false;
    this.boatUntil = this.time + BOAT_MS;
  }

  clickSun(): boolean {
    if (this.cloudUp || this.sunUp) return false;
    this.sunUp = true;
    this.info = "sun";
    this.vaporRuns = 2;
    this.vaporUntil = this.time + VAPOR_MS;
    this.cloudUp = true;
    this.cloudSince = this.time;
    return true;
  }

  get cloudClickable() {
    return this.info === "cloud";
  }

  clickCloud(): boolean {
    if (!this.cloudClickable) return false;
    this.sunUp = false;
    this.rain = true;
    this.rainUntil = this.time + RAIN_MS;
    this.info = "rain";
    return true;
  }

  clickPump(): boolean {
    if (this.river <= 0.2) return false;
    this.pump = true;
    this.info = "tower";
    return true;
  }

  clickSewage(): boolean {
    if (!(this.river > 0 && this.pump)) return false;
    this.sewage = true;
    this.info = "shower";
    return true;
  }

  /** Returns "done" the first time the cycle is complete. */
  clickShower(): "on" | "off" | "done" {
    if (!this.shower && this.sewage && this.pump && this.tower > 0.5) {
      this.shower = true;
      if (!this.cycleDone) {
        this.cycleDone = true;
        this.info = "done";
        return "done";
      }
      return "on";
    }
    this.shower = false;
    return "off";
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
    }
  }

  private events() {
    if (this.vaporRuns && this.time >= this.vaporUntil) {
      this.vaporRuns--;
      if (this.vaporRuns) this.vaporUntil = this.time + VAPOR_MS;
      else if (!this.cycleDone || this.info !== "done") this.info = "cloud";
    }
    if (this.rain && this.time >= this.rainUntil) {
      this.rain = false;
      this.cloudUp = false;
    }
    if (this.boatLeaving && this.time >= this.boatUntil) {
      this.boatLeaving = false;
      this.boatParked = true;
      this.shower = false;
    }
  }

  /** The 100 ms timer. */
  private tick() {
    if (this.rain && this.river < 1) this.river = Math.min(1, this.river + 0.01);
    if (this.river > 0 && this.pump && this.tower < 1 && !this.shower) {
      this.river = Math.max(0, this.river - 0.02);
      this.tower = Math.min(1, this.tower + 0.05);
    }
    if (this.tower > 0 && this.shower) this.tower = Math.max(0, this.tower - 0.02);
    if (this.tower <= 0 && this.boatParked) this.shower = false;
  }
}
