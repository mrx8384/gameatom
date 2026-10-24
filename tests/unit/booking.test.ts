import { describe, expect, it } from "vitest";
import { nextDays, normalizeMobile, validateBooking } from "../../src/atom-world/booking/booking";
import { EMPTY_CLUB, parseClub } from "../../src/atom-world/data/remoteMachines";

const ok = { game: "air-hockey", day: "2026-10-24", time: "18:30", people: 3, name: "علی", phone: "09123456789", note: "" };

describe("booking request", () => {
  it("accepts Persian digits and +98 numbers", () => {
    expect(normalizeMobile("۰۹۱۲ ۳۴۵ ۶۷۸۹")).toBe("09123456789");
    expect(normalizeMobile("+98 912 345 6789")).toBe("09123456789");
    expect(normalizeMobile("00989123456789")).toBe("09123456789");
    expect(normalizeMobile("0212345678")).toBeNull();
    expect(normalizeMobile("0912")).toBeNull();
  });

  it("validates every field", () => {
    expect(validateBooking(ok)).toEqual({});
    const e = validateBooking({ ...ok, game: "", time: "25:00", people: 0, name: " ", phone: "123", note: "x".repeat(301) });
    expect(Object.keys(e).sort()).toEqual(["game", "name", "note", "people", "phone", "time"]);
  });

  it("offers the next 7 days with Persian (Jalali) labels", () => {
    const d = nextDays(7, new Date(2026, 9, 24));
    expect(d).toHaveLength(7);
    expect(d[0].iso).toBe("2026-10-24");
    expect(d[0].label.startsWith("امروز")).toBe(true);
    expect(d[1].label.startsWith("فردا")).toBe(true);
    expect(d[0].label).toContain("آبان");
  });
});

describe("club info from the site", () => {
  it("keeps only valid values; nothing is made up", () => {
    const c = parseClub({ version: 1, club: { phone: "۰۲۱-۱۲۳۴۵۶۷۸", whatsapp: "https://wa.me/989123456789", telegram: "javascript:alert(1)", hours: "شنبه تا پنجشنبه، ۱۰ تا ۲۲", mapUrl: "http://maps.example" } });
    expect(c.phone).toBe("021-12345678");
    expect(c.whatsapp).toBe("https://wa.me/989123456789");
    expect(c.telegram).toBe("");
    expect(c.mapUrl).toBe("");
    expect(c.hours).toBe("شنبه تا پنجشنبه، ۱۰ تا ۲۲");
    expect(parseClub({ version: 1 })).toEqual(EMPTY_CLUB);
    expect(parseClub(null)).toEqual(EMPTY_CLUB);
  });
});
