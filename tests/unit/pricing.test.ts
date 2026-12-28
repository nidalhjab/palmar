import { describe, expect, it } from "vitest";
import { applyPercentOff, bestSale, saleStatus } from "@/lib/pricing";
import { saleInputSchema } from "@/schemas/sale";
import { addDays, zonedDay } from "@/lib/dates";

describe("applyPercentOff", () => {
  it("discounts in whole cents", () => {
    expect(applyPercentOff(100, 20)).toBe(80);
    expect(applyPercentOff(149.99, 15)).toBe(127.49); // 12749.15 cents -> 12749
    expect(applyPercentOff(0.05, 50)).toBe(0.03); // half-up
    expect(applyPercentOff(89.9, 10)).toBe(80.91);
  });
});

describe("saleStatus", () => {
  const now = new Date("2026-12-28T10:00:00Z");
  it("classifies by the half-open [startsAt, endsAt) window", () => {
    expect(saleStatus({ startsAt: "2026-12-29T00:00:00Z", endsAt: null }, now)).toBe("scheduled");
    expect(saleStatus({ startsAt: "2026-12-27T00:00:00Z", endsAt: null }, now)).toBe("active");
    expect(saleStatus({ startsAt: "2026-12-27T00:00:00Z", endsAt: "2026-12-28T10:00:00Z" }, now)).toBe("ended");
    expect(saleStatus({ startsAt: "2026-12-28T10:00:00Z", endsAt: "2026-12-28T10:00:01Z" }, now)).toBe("active");
  });
});

describe("bestSale", () => {
  it("takes the largest discount, then the longest-running", () => {
    const d = (s: string) => new Date(s);
    expect(bestSale([])).toBeNull();
    expect(bestSale([{ percentOff: 10, endsAt: null }, { percentOff: 25, endsAt: d("2027-01-01") }])?.percentOff).toBe(25);
    expect(bestSale([{ percentOff: 20, endsAt: d("2027-01-01") }, { percentOff: 20, endsAt: null }])?.endsAt).toBeNull();
    expect(bestSale([{ percentOff: 20, endsAt: d("2027-01-01") }, { percentOff: 20, endsAt: d("2027-02-01") }])?.endsAt).toEqual(d("2027-02-01"));
  });
});

describe("saleInputSchema", () => {
  const base = { scope: "CATEGORY" as const, targetId: "cat_1", percentOff: 20, startDate: "2026-12-28", endDate: "2026-12-30" };
  it("accepts a dated or open-ended sale", () => {
    expect(saleInputSchema.safeParse(base).success).toBe(true);
    expect(saleInputSchema.safeParse({ ...base, endDate: null }).success).toBe(true);
    expect(saleInputSchema.safeParse({ ...base, endDate: "2026-12-28" }).success).toBe(true);
  });
  it("rejects bad percentages and reversed dates", () => {
    expect(saleInputSchema.safeParse({ ...base, percentOff: 0 }).success).toBe(false);
    expect(saleInputSchema.safeParse({ ...base, percentOff: 95 }).success).toBe(false);
    expect(saleInputSchema.safeParse({ ...base, percentOff: 12.5 }).success).toBe(false);
    expect(saleInputSchema.safeParse({ ...base, endDate: "2026-12-27" }).success).toBe(false);
  });
});

describe("calendar day helpers", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 2)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("reads the calendar day in a timezone", () => {
    expect(zonedDay(new Date("2026-12-28T22:30:00Z"), "Asia/Riyadh")).toBe("2026-12-29");
    expect(zonedDay(new Date("2026-12-28T20:30:00Z"), "Asia/Riyadh")).toBe("2026-12-28");
  });
});
