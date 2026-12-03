// ==========================================
// 🧪 テスト: 熱中症警戒アラートの変換 (環境省 WBGT)
// ==========================================
// 📌 フィクスチャ wbgt-alert-20260815-17.csv は 2026/08/15 17時発表分の
// 実ファイル (UTF-8)。この回は 京都府 (当日フラグ1)・和歌山県 (当日1・
// 翌日1)・八重山地方 (当日1・翌日1) の3区域に発表があった。
// 📌 候補 URL の検証は基準時刻を引数で固定する (実時計に依存しない)
// 📌 ハブの convert-wbgt.test.ts から変換・候補 URL・構造の番人の
// テストを移したもの。ストア統合 (applyHeatSnapshot の差分) の
// テストはハブ側に残る (SPLIT-PLAN §5)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { heatLevelName, parseWbgtAlertCsv, wbgtCandidateUrls } from "../src/convert.js";

function fixtureText(name: string): string {
  return readFileSync(new URL(`../../tests/fixtures/${name}`, import.meta.url), "utf-8");
}

const CSV = fixtureText("wbgt-alert-20260815-17.csv");

describe("heat level names", () => {
  test("names levels 0-3", () => {
    assert.equal(heatLevelName(0), "発表なし");
    assert.equal(heatLevelName(1), "熱中症警戒アラート");
    assert.equal(heatLevelName(2), "熱中症特別警戒アラート判定");
    assert.equal(heatLevelName(3), "熱中症特別警戒アラート");
  });
});

describe("CSV conversion", () => {
  test("parses the CSV and drafts only the areas under alert (real fixture)", () => {
    const drafts = parseWbgtAlertCsv(CSV);
    assert.equal(drafts.length, 3);
    const kyoto = drafts.find((d) => d.areaCode === "260000");
    assert.ok(kyoto);
    assert.equal(kyoto.key, "heat:260000");
    assert.equal(kyoto.areaName, "京都府");
    assert.equal(kyoto.prefName, "京都");
    assert.equal(kyoto.level, 1);
    assert.equal(kyoto.levelName, "熱中症警戒アラート");
    assert.deepEqual(kyoto.target1, { date: "2026/08/15", flag: 1 });
    assert.deepEqual(kyoto.target2, { date: "2026/08/16", flag: 0 });
    assert.equal(kyoto.reportDate, "2026/08/15");
    assert.equal(kyoto.reportTime, "17:00:00");
    assert.equal(kyoto.reportDatetime, "2026-08-15T17:00:00+09:00");
    assert.equal(kyoto.time, kyoto.reportDatetime);
    // 🌡️ 和歌山県の日最高 WBGT は 17時列の友ケ島 33 が最大
    const wakayama = drafts.find((d) => d.areaCode === "300000");
    assert.ok(wakayama);
    assert.equal(wakayama.level, 1);
    assert.deepEqual(wakayama.target2, { date: "2026/08/16", flag: 1 });
    assert.equal(wakayama.maxWbgt, 33);
    assert.equal(wakayama.maxWbgtStation, "友ケ島");
  });

  test("keeps every station's daily-max WBGT (real fixture)", () => {
    const drafts = parseWbgtAlertCsv(CSV);
    // 🌡️ 和歌山県は全11地点。値の降順で、先頭は全体の最大と一致する
    const wakayama = drafts.find((d) => d.areaCode === "300000");
    assert.ok(wakayama);
    assert.deepEqual(wakayama.stations, [
      { name: "友ケ島", wbgt: 33 },
      { name: "かつらぎ", wbgt: 29 },
      { name: "川辺", wbgt: 29 },
      { name: "栗栖川", wbgt: 29 },
      { name: "新宮", wbgt: 29 },
      { name: "潮岬", wbgt: 29 },
      { name: "清水", wbgt: 28 },
      { name: "西川", wbgt: 28 },
      { name: "和歌山", wbgt: 27 },
      { name: "龍神", wbgt: 27 },
      { name: "高野山", wbgt: 24 },
    ]);
    assert.equal(wakayama.stations[0].wbgt, wakayama.maxWbgt);
    assert.equal(wakayama.stations[0].name, wakayama.maxWbgtStation);
    // 🌡️ 京都府は全8地点
    const kyoto = drafts.find((d) => d.areaCode === "260000");
    assert.ok(kyoto);
    assert.equal(kyoto.stations.length, 8);
    assert.deepEqual(kyoto.stations[0], { name: "宮津", wbgt: 29 });
  });

  test("candidate URLs are today's newest first, then yesterday's", () => {
    const urls = wbgtCandidateUrls(new Date("2026-08-15T08:00:00Z")); // JST 17:00
    assert.equal(urls.length, 8);
    assert.ok(urls[0].endsWith("/2026/alert_20260815_17.csv"));
    assert.ok(urls[1].endsWith("/2026/alert_20260815_14.csv"));
    assert.ok(urls[4].endsWith("/2026/alert_20260814_17.csv"));
  });
});

describe("structure guard (判断記録 37)", () => {
  test("structurally invalid CSV throws instead of reading as all-clear", () => {
    // 🛡️ 空テキスト・メタ行の欠落・表見出しの欠落は形式変更として
    // 例外にする (「発表なし」の空スナップショットに化けさせない)
    assert.throws(() => parseWbgtAlertCsv(""));
    assert.throws(() => parseWbgtAlertCsv("   \n"));
    assert.throws(() => parseWbgtAlertCsv("<html>error</html>"));
    const noMeta = CSV.split("\n").filter((l) => !l.startsWith("ReportDate,")).join("\n");
    assert.throws(() => parseWbgtAlertCsv(noMeta), /ReportDate/);
    const noHeader = CSV.split("\n").filter((l) => !l.startsWith("府県予報区,")).join("\n");
    assert.throws(() => parseWbgtAlertCsv(noHeader), /見出し/);
  });

  test("a valid CSV with every flag off is a legitimate empty result", () => {
    // 📌 メタ行と見出し行があり、全区域のフラグが 0 なら構造が
    // 保証する正当な0件 (全解除) として空配列を返す。データ行は
    // 4列目が6桁の区域コード、7・8列目が対象日フラグで見分ける
    const lines = CSV.split("\n").map((l) => {
      const cols = l.split(",");
      if (
        cols.length >= 8 &&
        /^\d{6}$/.test(cols[3]) &&
        /^\d+$/.test(cols[6]) &&
        /^\d+$/.test(cols[7])
      ) {
        cols[6] = "0";
        cols[7] = "0";
        return cols.join(",");
      }
      return l;
    });
    assert.deepEqual(parseWbgtAlertCsv(lines.join("\n")), []);
  });
});
