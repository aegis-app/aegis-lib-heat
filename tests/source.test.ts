// ==========================================
// 🧪 テスト: 熱中症警戒アラートの取り込み (候補巡回)
// ==========================================
// 📌 ハブの ingest-sources.test.ts から熱中症分の取得層テストを
// 移したもの。候補を順に試して最初に取得できた CSV を変換し、
// 全滅なら null、形式異常なら例外になることを固定する
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fetchHeatSnapshot } from "../src/source.js";

function fixtureText(name: string): string {
  return readFileSync(new URL(`../../tests/fixtures/${name}`, import.meta.url), "utf-8");
}

test("候補を順に試し、取得できた CSV を変換する。全滅なら null", async () => {
  const csv = fixtureText("wbgt-alert-20260815-17.csv");
  // 📌 発表ファイルの候補は時刻依存のため、基準時刻をフィクスチャの日に固定する
  const now = new Date("2026-08-15T18:00:00+09:00");
  let calls = 0;
  const drafts = await fetchHeatSnapshot({
    now,
    fetchText: async () => {
      calls += 1;
      if (calls < 3) throw new Error("not found");
      return csv;
    },
  });
  assert.ok(drafts);
  assert.ok(drafts.length > 0);
  assert.equal(calls, 3);
  const none = await fetchHeatSnapshot({
    now,
    fetchText: async () => {
      throw new Error("not found");
    },
  });
  assert.equal(none, null);
});

test("取得できた CSV が形式異常なら null ではなく例外になる (判断記録 37)", async () => {
  const now = new Date("2026-08-15T18:00:00+09:00");
  // 📌 全候補が「取得はできるが形式が壊れている」場合、全解除の
  // 空スナップショットにも、状態不明の null にもせず、失敗として伝える
  await assert.rejects(
    () =>
      fetchHeatSnapshot({
        now,
        fetchText: async () => "<html><body>format changed</body></html>",
      }),
    /形式変更の疑い/,
  );
  // 📌 形式異常の候補があっても、別の候補が健全ならそちらを使う
  const csv = fixtureText("wbgt-alert-20260815-17.csv");
  let calls = 0;
  const drafts = await fetchHeatSnapshot({
    now,
    fetchText: async () => {
      calls += 1;
      return calls === 1 ? "broken,csv" : csv;
    },
  });
  assert.ok(drafts && drafts.length > 0);
});
