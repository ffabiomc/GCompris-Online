// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/canal_lock/CanalLock.qml: two water
// locks (yellow, low in the walls) fill or empty the chamber, two doors
// (green) let the boat in or out, and Tux's boat goes from the low side of
// the canal (left) to the high side (right) to fetch the logs, and back.

export type Boat = "left" | "middleDown" | "middleUp" | "right";
export type Sound = "lock" | "doorOpen" | "doorClose" | "crash" | "water" | null;

export class Canal {
  lock1 = false;
  lock2 = false;
  door1 = false;
  door2 = false;
  /** a door counts as opened only once its animation is over (Lock.opened) */
  door1Opened = false;
  door2Opened = false;
  water: "down" | "up" = "down";
  boat: Boat = "left";
  /** the boat carries the logs after reaching the right side */
  loaded = false;

  /** Yellow lock 1 links the chamber to the low side: empties it. */
  clickLock1(): Sound {
    if (!this.lock1 && !this.door2 && !this.lock2) {
      this.lock1 = true;
      this.setWater("down");
      return "lock";
    }
    if (this.lock1) {
      this.lock1 = false;
      return "lock";
    }
    return "crash";
  }

  /** Yellow lock 2 links the chamber to the high side: fills it. */
  clickLock2(): Sound {
    if (!this.lock2 && !this.door1 && !this.lock1) {
      this.lock2 = true;
      this.setWater("up");
      return "lock";
    }
    if (this.lock2) {
      this.lock2 = false;
      return "lock";
    }
    return "crash";
  }

  clickDoor1(): Sound {
    if (!this.door1 && this.water === "down") {
      this.door1 = true;
      return "doorOpen";
    }
    if (this.door1) {
      this.door1 = this.door1Opened = false;
      return "doorClose";
    }
    return "crash";
  }

  clickDoor2(): Sound {
    if (!this.door2 && this.water === "up") {
      this.door2 = true;
      return "doorOpen";
    }
    if (this.door2) {
      this.door2 = this.door2Opened = false;
      return "doorClose";
    }
    return "crash";
  }

  /** Water state changes carry a boat in the chamber up or down. */
  private setWater(w: "down" | "up") {
    this.water = w;
    if (w === "up" && this.boat === "middleDown") this.boat = "middleUp";
    else if (w === "down" && this.boat === "middleUp") this.boat = "middleDown";
  }

  /** A click on the boat moves it through an opened door. */
  clickBoat(): boolean {
    const prev = this.boat;
    if (this.boat === "left" && this.door1Opened) this.boat = "middleDown";
    else if (this.boat === "middleUp" && this.door2Opened) this.boat = "right";
    else if (this.boat === "right" && this.door2Opened) this.boat = "middleUp";
    else if (this.boat === "middleDown" && this.door1Opened) this.boat = "left";
    return prev !== this.boat;
  }

  /** When the boat arrives: true the first time it reaches the logs. */
  arrived(): boolean {
    if (this.boat === "right" && !this.loaded) {
      this.loaded = true;
      return true;
    }
    if (this.boat === "left") this.loaded = false;
    return false;
  }
}
