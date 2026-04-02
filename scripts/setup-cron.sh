#!/bin/bash
# 毎朝6:30にXポスト自動生成を実行するcronジョブを設定します

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NODE_PATH="$(which node)"
LOG_FILE="$SCRIPT_DIR/output/cron.log"

CRON_LINE="30 6 * * * ANTHROPIC_API_KEY=\$ANTHROPIC_API_KEY $NODE_PATH $SCRIPT_DIR/generate-posts.js >> $LOG_FILE 2>&1"

# 既存のcronと重複しないよう確認してから追加
(crontab -l 2>/dev/null | grep -v "generate-posts.js"; echo "30 6 * * * ANTHROPIC_API_KEY=$(echo $ANTHROPIC_API_KEY) $NODE_PATH $SCRIPT_DIR/generate-posts.js >> $LOG_FILE 2>&1") | crontab -

echo "✅ cronジョブを設定しました（毎朝 6:30 に実行）"
echo ""
echo "確認コマンド: crontab -l"
echo "ログ確認:     tail -f $LOG_FILE"
echo ""
echo "⚠️  ANTHROPIC_API_KEY が環境変数に設定されていることを確認してください"
