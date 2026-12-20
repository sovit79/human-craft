# Writing AI-tell taxonomy — Japanese (日本語)

Language-specific extension for `humanize-writing`. Load **after** the universal taxonomy
(`references/ai-tell-taxonomy.md`). Universal tells (W-D through W-M) apply to Japanese prose too.

> Sourcing: cross-checked against AI-generated Japanese content (2025–2026) from ChatGPT, Gemini
> and Claude, public "AI 文章 特徴" analyses, and Japanese translationese (翻訳調) writing guides.
> Japanese AI text is dominated by business-document register, katakana loanwords, and
> 「〜が重要です」-type closing sentences.

---

## JA-A · Vocabulary tells (語彙)

| Severity | Examples |
|---|---|
| S2 | 活用する (use — 使う is natural), 実現する (achieve), 向上させる (improve), 最適化する, 促進する, 強化する, 支援する (support — vague subject), 提供する, 包括的 (comprehensive), 多様な (diverse — empty modifier), 効果的 (effective), 重要 (important — attached to every claim), 不可欠 (essential), 鍵となる (key), シームレス (seamless), ロバスト (robust), 革新的 (innovative) |
| S3 | パラダイム, シナジー, エコシステム (non-biological), ホリスティック, エンパワー |

**Fix:** use the word you'd say in a meeting. 活用する → 使う, 実現する → 作る / できるようにする,
向上させる → 上げる / 良くなる, 最適化する → 無駄をなくす / 速くする, 提供する → 渡す / 出す.
Cut 多様な / 効果的 / 重要 when the noun already says it.

---

## JA-B · Stock openers (定型の書き出し)

| Severity | Examples |
|---|---|
| **S1** | 「現代社会において」「〜が進む中で」「〜の時代において」「近年、〜の重要性が高まっています」「ビジネス環境が急速に変化する中」 |
| S2 | 「本記事では〜について解説します」「では、〜について見ていきましょう」「まず初めに」「結論から言うと」 |

**Fix:** start on the first real point. Delete the runway; the sentence that follows is the
opening.

---

## JA-C · 「単なるXではなくY」antithesis

| Severity | Pattern |
|---|---|
| **S1** | 「単なるツールではなく、〜です」「これは〜にとどまらず、〜」 |
| **S1** | 「〜だけでなく、〜も重要です」 used as the main construction in every paragraph |

**Fix:** state the claim directly. 「単なるツールではなく、働き方を変える仕組みです」→
「チームの働き方を変えます。」Pick the half that is true.

---

## JA-D · Connective overuse (接続詞の多用)

| Severity | Pattern |
|---|---|
| **S1** | 第一に／第二に／第三に (or 一つ目／二つ目／三つ目) stacked in consecutive paragraphs |
| S2 | さらに／また／したがって／しかしながら／加えて／一方で as sentence starters throughout |
| S2 | 「このように」「これにより」「その結果として」 repeating as manufactured links |

**Fix:** delete the connector — the next sentence usually stands alone. したがって → 「だから」 or
nothing. さらに → cut. If a link is genuinely needed, use a plain conjunction.

---

## JA-E · Register & translationese (文体・翻訳調)

| Severity | Pattern |
|---|---|
| S2 | Every sentence ends 「〜することが重要です」「〜する必要があります」「〜することが求められます」 |
| S2 | 「〜と言えるでしょう」「〜ではないでしょうか」 hedging on every claim |
| S2 | Excessive 名詞化: 「〜の実現」「〜の向上」「〜化」「〜性」 where a verb would read naturally |
| S2 | 「〜に対して」「〜において」「〜を通じて」「〜に関して」 stacked as formal connectors |

**Fix:** vary sentence endings (plain statement, question, short imperative). 「改善が必要です」→
「直しましょう」 or name the action. 翻訳調 passives (「〜が行われています」) → active subject.

---

## JA-F · Conclusion tells (結論の定型句)

| Severity | Pattern |
|---|---|
| S2 | 「結論として」「まとめると」「以上のように」「最後に」「総じて」 |
| **S1** | A wrap-up sentence closing every section: 「〜が重要であることが分かります」 |

**Fix:** end on the last real point. Delete the label sentence; the reader already saw the case.

---

## Detector output format

```json
{
  "findings": [
    {
      "id": "JA-A",
      "severity": "S2",
      "span": {"start": 12, "end": 20},
      "text": "活用することで",
      "note": "vocabulary tell",
      "fix_direction": "use 使う in the natural form"
    }
  ]
}
```

---

## Versioning

### Candidates (unpromoted)
- *「〜に他なりません」 as an emphatic closer* — needs examples.
- *「〜させていただきます」 in non-humble marketing copy* — needs examples.
