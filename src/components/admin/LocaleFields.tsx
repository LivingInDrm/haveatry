"use client";

import { useState } from "react";

export type LocaleValue = {
  locale: string;
  label: string;
  name: string;
  tagline: string;
  description: string;
  highlights: string;
  specs: string;
};

/**
 * 多语言文案编辑：所有语言的 input 始终挂载（只是隐藏），
 * 这样一次提交就能保存全部语言，不会因为切换标签丢数据。
 */
export function LocaleFields({ values }: { values: LocaleValue[] }) {
  const [active, setActive] = useState(values[0]?.locale ?? "en");

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {values.map((v) => (
          <button
            key={v.locale}
            type="button"
            onClick={() => setActive(v.locale)}
            className={`chip border px-3 py-1.5 text-[12.5px] ${
              active === v.locale ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white"
            }`}
          >
            {v.label}
            {v.name ? "" : <span className="opacity-60"> ·未填</span>}
          </button>
        ))}
      </div>

      {values.map((v) => (
        <div key={v.locale} className={active === v.locale ? "space-y-3" : "hidden"}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">商品名（{v.label}）</label>
              <input name={`name_${v.locale}`} defaultValue={v.name} className="input py-2.5 text-[14px]" />
            </div>
            <div>
              <label className="label">一句话卖点</label>
              <input name={`tagline_${v.locale}`} defaultValue={v.tagline} className="input py-2.5 text-[14px]" />
            </div>
          </div>
          <div>
            <label className="label">详情描述</label>
            <textarea
              name={`description_${v.locale}`}
              defaultValue={v.description}
              rows={5}
              className="input text-[14px]"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">卖点列表（每行一条）</label>
              <textarea
                name={`highlights_${v.locale}`}
                defaultValue={v.highlights}
                rows={4}
                className="input text-[14px]"
              />
            </div>
            <div>
              <label className="label">规格参数 JSON：[{"{"}&quot;k&quot;:&quot;材质&quot;,&quot;v&quot;:&quot;竹&quot;{"}"}]</label>
              <textarea
                name={`specs_${v.locale}`}
                defaultValue={v.specs}
                rows={4}
                className="input font-mono text-[12.5px]"
              />
            </div>
          </div>
          <p className="text-[12px] text-ink-500">
            留空商品名即表示不提供该语言，前台会自动回落到英文。
          </p>
        </div>
      ))}
    </div>
  );
}
