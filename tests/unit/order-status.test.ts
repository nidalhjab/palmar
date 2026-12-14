import { describe, expect, it } from "vitest";
import { ORDER_ACTIONS, ORDER_STATUSES, TRANSITIONS, availableActions, canTransition } from "@/lib/orders/status";

describe("order status machine", () => {
  it("follows the documented lifecycle", () => {
    expect(availableActions("PENDING_APPROVAL").sort()).toEqual(["approve", "cancel", "decline"]);
    expect(availableActions("IN_PROGRESS").sort()).toEqual(["cancel", "dispatch"]);
    expect(availableActions("ON_THE_WAY").sort()).toEqual(["cancel", "complete"]);
  });
  it("has no way out of terminal statuses", () => {
    for (const s of ["DONE", "DECLINED", "CANCELED"] as const) expect(availableActions(s)).toEqual([]);
  });
  it("only allows declining before approval (i.e. before stock is deducted)", () => {
    for (const s of ORDER_STATUSES) expect(canTransition("decline", s)).toBe(s === "PENDING_APPROVAL");
  });
  it("cannot skip steps", () => {
    expect(canTransition("dispatch", "PENDING_APPROVAL")).toBe(false);
    expect(canTransition("complete", "IN_PROGRESS")).toBe(false);
    expect(canTransition("approve", "IN_PROGRESS")).toBe(false);
  });
  it("defines a target for every action", () => {
    for (const a of ORDER_ACTIONS) expect(ORDER_STATUSES).toContain(TRANSITIONS[a].to);
  });
});
