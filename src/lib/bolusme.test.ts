import { describe, expect, it } from "vitest";
import { kalaniDagit, oranlaBol, paylariOku } from "./bolusme";

describe("oranlaBol", () => {
  it("eşit oranlarda artan kuruşu baştakilere verir", () => {
    expect(oranlaBol(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });

  it("2:1:1 kirayı doğru böler", () => {
    expect(oranlaBol(1_500_000, [2, 1, 1])).toEqual([
      750_000, 375_000, 375_000,
    ]);
  });

  it("toplam her zaman korunur", () => {
    const paylar = oranlaBol(1_001, [3, 7, 11]);
    expect(paylar.reduce((a, b) => a + b, 0)).toBe(1_001);
  });

  it("artığı en büyük kesirli kısma verir", () => {
    expect(oranlaBol(10, [1, 2])).toEqual([3, 7]);
  });
});

describe("kalaniDagit", () => {
  it("kalanı herkese eşit ekler", () => {
    expect(kalaniDagit([60_000, 0, 0], 100_000)).toEqual([
      73_334, 13_333, 13_333,
    ]);
  });

  it("kalan yoksa null döner", () => {
    expect(kalaniDagit([50, 50], 100)).toBeNull();
  });
});

describe("paylariOku", () => {
  it("eşit bölüşmede sadece kişileri döndürür", () => {
    expect(paylariOku("esit", ["a", "b"], {}, 100)).toEqual({
      paylar: [{ kisi: "a" }, { kisi: "b" }],
    });
  });

  it("tutarla bölüşmede boş ve sıfır payları atar", () => {
    expect(
      paylariOku("tutar", ["a", "b", "c"], { a: "60", b: "40", c: "" }, 10_000),
    ).toEqual({
      paylar: [
        { kisi: "a", deger: 6_000 },
        { kisi: "b", deger: 4_000 },
      ],
    });
  });

  it("toplam tutmazsa hata verir", () => {
    expect(paylariOku("tutar", ["a"], { a: "50" }, 10_000)).toHaveProperty(
      "hata",
    );
  });

  it("geçersiz oranı reddeder", () => {
    expect(paylariOku("oran", ["a"], { a: "0" }, 100)).toHaveProperty("hata");
    expect(paylariOku("oran", ["a"], { a: "2" }, 100)).toEqual({
      paylar: [{ kisi: "a", deger: 2 }],
    });
  });

  it("değişken tutarda tutarla bölüşmeye izin vermez", () => {
    expect(paylariOku("tutar", ["a"], { a: "5" }, null)).toHaveProperty("hata");
  });
});
