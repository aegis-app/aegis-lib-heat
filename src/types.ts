// ==========================================
// 🌡️ 熱中症警戒アラートのイベント型
// ==========================================
// 📌 ハブの types.ts から分離。封筒 (A2sEventBase) は
// aegis-lib-core が正で、本ファイルは熱中症固有の形だけを持つ
// 📌 同一視キーは "heat:<府県予報区等コード>" (例 "heat:130000")。
// warning と同じ有効集合型で、ストアは発表中の区域だけを保持する
// (保持モデルはハブ store.ts の applyHeatSnapshot を参照)。スコープは
// CSV 全体を1つとする (ファイルが取得できた場合のみ差分を適用し、
// 取得できない場合は前回状態を保持する)。
// 📌 本データは環境省熱中症予防情報サイトからの提供情報を利用して
// いる。CSV は参考情報という位置づけで、正式発表は環境省のサイト/
// 報道発表が正である
import type { A2sEventBase } from "aegis-lib-core";

// 🌡️ 地点別の日最高 WBGT (環境省 CSV の地点別列の1地点分)
export interface HeatStation {
  // 📍 地点名 (CSV 原表記)
  name: string;
  // 🌡️ 日最高 WBGT (発表回ごとの列を通じた最大値)
  wbgt: number;
}

export interface HeatEvent extends A2sEventBase {
  kind: "heat";
  // 📍 府県予報区等コード (CSV の「府県予報区等コード」)
  areaCode: string;
  // 📍 府県予報区名 (例「東京都」「石狩・空知・後志地方」)
  areaName: string;
  // 📍 都道府県名 (CSV の「都道府県名」)
  prefName: string;
  // 📌 レベル (TargetDate1/2 フラグの最大値。フラグ 9=発表時間外は
  // 0 として扱う): 0=発表なし / 1=熱中症警戒アラート /
  // 2=熱中症特別警戒アラートの判定 / 3=熱中症特別警戒アラート
  level: number;
  // 📌 レベル名 (level の表示名。解除イベントでは「発表なし」)
  levelName: string;
  // 🎯 対象日1 (当日) とそのフラグ
  target1: { date: string; flag: number };
  // 🎯 対象日2 (翌日) とそのフラグ
  target2: { date: string; flag: number };
  // 🌡️ 日最高 WBGT (区域内の地点別値の最大値)。地点別値が無ければ null
  maxWbgt: number | null;
  // 🌡️ 日最高 WBGT を記録した地点名。無ければ null
  maxWbgtStation: string | null;
  // 🌡️ 地点別の日最高 WBGT の全件 (値の降順)。従来は最大値と
  // 地点名だけを残して捨てていた (判断記録 23)。地点別値が
  // 無ければ空配列
  stations: HeatStation[];
  // 🕐 発表日 (CSV ファイルの ReportDate 原表記 "2026/08/15")
  reportDate: string;
  // 🕐 発表時刻 (CSV ファイル名の時刻に対応する ReportTime 原表記)
  reportTime: string;
  // 🕐 発表日時 (ISO 8601)
  reportDatetime: string;
  // 🕐 代表時刻 (= reportDatetime)
  time: string;
  // 📌 解除イベントかどうか。ストアに保持されるのは常に false で、
  // true のものは applyHeatSnapshot が配信専用に生成する
  released: boolean;
}

export type HeatDraft = Omit<HeatEvent, "id" | "source" | "sources" | "receivedAt" | "updatedAt">;
