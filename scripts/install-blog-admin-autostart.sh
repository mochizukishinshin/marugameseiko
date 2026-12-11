#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd -P)"
LABEL="jp.izayokohama.blogadmin"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
if [[ "$(uname)" != "Darwin" ]]; then echo "Mac専用です"; exit 1; fi
if ! command -v node >/dev/null || ! command -v gh >/dev/null; then
  echo "Node.jsまたはGitHub CLIが見つかりません。"; exit 1
fi
if ! gh auth status >/dev/null 2>&1; then echo "GitHub CLIの認証が必要です。"; exit 1; fi
# LaunchAgent configuration is not exposed to the public web.
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array>
    <string>/bin/bash</string>
    <string>$ROOT/scripts/start-blog-admin.sh</string>
  </array>
  <key>WorkingDirectory</key><string>$ROOT</string>
  <key>EnvironmentVariables</key><dict>
    <key>PATH</key><string>$PATH</string>
    <key>HOME</key><string>$HOME</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/iza-yokohama-blog-admin.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/iza-yokohama-blog-admin-error.log</string>
</dict>
</plist>
EOF
USER_ID="$(id -u)"
launchctl bootout "gui/$USER_ID/$LABEL" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$USER_ID" "$PLIST"
launchctl kickstart -k "gui/$USER_ID/$LABEL"
sleep 2
open "http://127.0.0.1:4187/admin/"
echo
echo "設定が完了しました。今後はMacログイン後、Chromeのブックマークから管理画面を開けます。"
echo "URL: http://127.0.0.1:4187/admin/"
echo "ターミナルでサーバーを起動する必要はありません。"
echo "Macが起動しており、ログインしている間に利用できます。"
