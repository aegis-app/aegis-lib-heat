# aegis-lib-heat

熱中症警戒アラート (環境省 WBGT 電子情報提供サービス) の取り込みライブラリ。
Aegis ハブ (aegis-alert-system) の `src/sources/wbgt.ts` / `src/convert/wbgt.ts`
から分離した種別ライブラリ (種別 `heat`)。

- 変換 (`convert`): アラート発表情報 CSV の構造化解釈と候補 URL の
  組み立て。構造の番人 (判断記録 37): 空テキスト・ReportDate メタ行の
  欠落・表見出しの欠落は例外とし、形式変更を「発表なし (全解除)」と
  誤読しない。正当な0件は「見出しがあり全区域フラグ 0」の形でのみ生じる
- 巡回 (`source`): `fetchHeatSnapshot()` が当日分→前日分の候補を順に
  試し、最初に取得できた CSV の下書き (HeatDraft) を返す。どの候補も
  取得できなければ null (季節外など。呼び出し側は前回状態を保持する)。
  取得できた候補がすべて形式異常なら例外にする
- 型 (`types`): `HeatEvent` / `HeatDraft` / `HeatStation`
  (封筒 `A2sEventBase` は aegis-lib-core が正)

依存: `aegis-lib-core` (数値解釈・テキスト取得・封筒型)

Python 版: 兄弟リポジトリ `aegis-lib-heat-py` (同じフィクスチャを
契約として、出力の一致を契約テストで固定している。二言語方針は
`https://github.com/aegis-app/aegis-lib-core/blob/main/SPLIT-PLAN.md` 参照)

## 使い方

```ts
import { fetchHeatSnapshot } from "aegis-lib-heat";

const drafts = await fetchHeatSnapshot();
if (drafts === null) {
  // 季節外などでファイル自体が無い。前回状態を保持する
} else {
  for (const draft of drafts) {
    console.log(draft.areaName, draft.levelName, draft.maxWbgt);
  }
}
```

```python
# Python 版 (aegis-lib-heat-py)
from aegis_lib_heat import fetch_heat_snapshot

drafts = fetch_heat_snapshot()
if drafts is not None:
    for draft in drafts:
        print(draft.area_name, draft.level_name, draft.max_wbgt)
```

## テスト

```sh
npm test   # tsc ビルド + node --test (8件、実フィクスチャ使用)
```
