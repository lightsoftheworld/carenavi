#!/usr/bin/env node
/**
 * 介護情報 X ポスト自動生成スクリプト
 * 毎朝 6:30 に cron で実行し、その日の投稿案を3つ提案します。
 *
 * 使い方:
 *   node generate-posts.js
 *
 * 環境変数:
 *   ANTHROPIC_API_KEY  - Anthropic API キー（必須）
 */

import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── テーマのローテーション（曜日別） ──────────────────────────────────
const DAILY_THEMES = [
  "在宅介護のコツや工夫（日曜）",
  "介護保険・制度・サービスの活用（月曜）",
  "認知症ケアの実践（火曜）",
  "介護者のメンタルヘルス・休息（水曜）",
  "食事・栄養・飲み込みケア（木曜）",
  "住環境の整備・福祉用具（金曜）",
  "家族間のコミュニケーション・役割分担（土曜）",
];

function getTodayTheme() {
  const day = new Date().getDay(); // 0=日〜6=土
  return DAILY_THEMES[day];
}

function getDateString() {
  return new Date().toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
}

async function generatePosts() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("❌ ANTHROPIC_API_KEY が設定されていません。");
    console.error("   export ANTHROPIC_API_KEY=your_key_here");
    process.exit(1);
  }

  const client = new Anthropic({ apiKey });
  const todayTheme = getTodayTheme();
  const today = getDateString();

  console.log(`\n📅 ${today}`);
  console.log(`🎯 今日のテーマ：${todayTheme}`);
  console.log("⏳ 投稿案を生成中...\n");

  const prompt = `あなたは介護情報を発信するXアカウントの運営者です。
毎朝フォロワーに役立つ情報を投稿しています。

今日のテーマ：${todayTheme}

以下の条件で、Xに投稿する介護関連のポスト案を3つ作成してください。

【条件】
- 各ポストは日本語で140文字以内（ハッシュタグも含む）
- 実用的で、明日すぐ使えるような具体的な情報
- 読者は介護をしている家族（40〜70代が中心）
- 親しみやすく、押し付けがましくないトーン
- 各ポストに関連するハッシュタグを1〜2個含める（例：#介護 #認知症 など）
- 3つのポストは内容が重複しないようにする

【出力形式】
以下のJSON形式で出力してください（JSON以外のテキストは不要）：
{
  "posts": [
    {
      "text": "投稿本文（ハッシュタグ含む）",
      "char_count": 文字数,
      "point": "このポストのポイントを一言で"
    },
    {
      "text": "...",
      "char_count": 文字数,
      "point": "..."
    },
    {
      "text": "...",
      "char_count": 文字数,
      "point": "..."
    }
  ]
}`;

  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  });

  // レスポンスからテキストを取得
  const rawText = response.content.find((b) => b.type === "text")?.text ?? "";

  // JSONを抽出してパース
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error("❌ JSONの解析に失敗しました。");
    console.error("Raw response:", rawText);
    process.exit(1);
  }

  const result = JSON.parse(jsonMatch[0]);

  // ── ターミナル表示 ────────────────────────────────────────────────
  console.log("━".repeat(60));
  console.log(`  📝 本日の投稿候補（${today}）`);
  console.log("━".repeat(60));

  result.posts.forEach((post, i) => {
    console.log(`\n【候補 ${i + 1}】（${post.char_count}文字）`);
    console.log(`💡 ${post.point}`);
    console.log(`\n${post.text}`);
    console.log();
  });

  console.log("━".repeat(60));
  console.log("✅ 投稿したい案をコピーしてXに貼り付けてください。");
  console.log();

  // ── ファイル保存 ──────────────────────────────────────────────────
  const outputDir = path.join(__dirname, "output");
  fs.mkdirSync(outputDir, { recursive: true });

  const dateTag = new Date()
    .toLocaleDateString("ja-JP", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
    .replace(/\//g, "-");

  const outputPath = path.join(outputDir, `posts-${dateTag}.md`);

  const md = `# Xポスト候補 ${today}\n\nテーマ：${todayTheme}\n\n${result.posts
    .map(
      (p, i) =>
        `## 候補 ${i + 1}（${p.char_count}文字）\n\n> ${p.point}\n\n\`\`\`\n${p.text}\n\`\`\`\n`
    )
    .join("\n")}\n`;

  fs.writeFileSync(outputPath, md, "utf8");
  console.log(`💾 保存先：${outputPath}\n`);
}

generatePosts().catch((err) => {
  console.error("❌ エラーが発生しました：", err.message);
  process.exit(1);
});
