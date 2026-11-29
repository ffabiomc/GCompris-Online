import { describe, expect, it } from "vitest";
import { Canal } from "./engine";

describe("canal_lock", () => {
  it("takes the boat up through the lock and back", () => {
    const c = new Canal();
    expect(c.clickDoor2()).toBe("crash"); // water is low
    expect(c.clickBoat()).toBe(false); // door 1 closed
    expect(c.clickDoor1()).toBe("doorOpen");
    expect(c.clickBoat()).toBe(false); // still opening
    c.door1Opened = true;
    expect(c.clickBoat()).toBe(true);
    expect(c.boat).toBe("middleDown");
    expect(c.clickLock2()).toBe("crash"); // door 1 open
    expect(c.clickDoor1()).toBe("doorClose");
    expect(c.clickLock2()).toBe("lock");
    expect(c.water).toBe("up");
    expect(c.boat).toBe("middleUp");
    expect(c.clickLock1()).toBe("crash"); // two locks never open together
    c.clickLock2();
    expect(c.clickDoor2()).toBe("doorOpen");
    c.door2Opened = true;
    expect(c.clickBoat()).toBe(true);
    expect(c.boat).toBe("right");
    expect(c.arrived()).toBe(true);
    expect(c.arrived()).toBe(false);
    // and back down
    c.clickBoat();
    expect(c.boat).toBe("middleUp");
    c.clickDoor2();
    expect(c.clickLock1()).toBe("lock");
    expect(c.boat).toBe("middleDown");
    c.clickLock1();
    c.clickDoor1();
    c.door1Opened = true;
    c.clickBoat();
    expect(c.boat).toBe("left");
    c.arrived();
    expect(c.loaded).toBe(false);
  });
});
