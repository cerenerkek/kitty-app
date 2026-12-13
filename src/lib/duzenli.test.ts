import { describe, expect, it } from "vitest";
import { ayEkle, buAyBekliyor, sonrakiTarih } from "./duzenli";

const kural = (gun: number, baslangic: string, islenen: string[] = []) => ({
  gun,
  baslangic,
  islendiMi: (d: string) => islenen.includes(d),
});

describe("ayEkle", () => {
  it("yıl sonunu geçer", () => {
    expect(ayEkle("2026-12-01", 1)).toBe("2027-01-01");
  });
});

describe("sonrakiTarih", () => {
  it("günü gelmediyse bu ay", () => {
    expect(sonrakiTarih(kural(20, "2026-12-01"), "2026-12-14")).toBe(
      "2026-12-20",
    );
  });

  it("işlendiyse gelecek ay", () => {
    expect(
      sonrakiTarih(kural(1, "2026-12-01", ["2026-12-01"]), "2026-12-14"),
    ).toBe("2027-01-01");
  });

  it("başlangıç ileride ise oradan", () => {
    expect(sonrakiTarih(kural(5, "2027-01-01"), "2026-12-14")).toBe(
      "2027-01-05",
    );
  });

  it("bugün vadesi ve işlenmediyse bugün", () => {
    expect(sonrakiTarih(kural(14, "2026-12-01"), "2026-12-14")).toBe(
      "2026-12-14",
    );
  });
});

describe("buAyBekliyor", () => {
  it("günü geçti ve girilmediyse bekliyor", () => {
    expect(buAyBekliyor(kural(10, "2026-12-01"), "2026-12-14")).toBe(true);
  });

  it("girildiyse beklemiyor", () => {
    expect(
      buAyBekliyor(kural(10, "2026-12-01", ["2026-12-01"]), "2026-12-14"),
    ).toBe(false);
  });

  it("günü gelmediyse beklemiyor", () => {
    expect(buAyBekliyor(kural(20, "2026-12-01"), "2026-12-14")).toBe(false);
  });

  it("başlangıç gelecek aysa beklemiyor", () => {
    expect(buAyBekliyor(kural(10, "2027-01-01"), "2026-12-14")).toBe(false);
  });
});
