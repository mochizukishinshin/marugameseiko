#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "この補助スクリプトはMac用です。Windows等ではnpm run blog:adminを使用してください。"
  exit 1
fi
echo "いざ横浜 | ブログ管理画面の起動確認"
echo
if ! command -v node >/dev/null 2>&1; then
  echo "Node.jsが見つかりません。https://nodejs.org/ からNode.js 22以上をインストールしてください。"
  exit 1
fi
NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if (( NODE_MAJOR < 22 )); then
  echo "Node.jsが古いです（現在: $(node --version)）。Node.js 22以上が必要です。"
  exit 1
fi
if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLIが見つかりません。https://cli.github.com/ からMac版をインストールしてください。"
  echo "Homebrewを既に利用している場合は brew install gh でも導入できます。"
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "GitHubの認証が必要です。次のコマンドを実行してください: gh auth login"
  echo "認証後、もう一度このスクリプトを実行してください。"
  exit 1
fi
LOGIN="$(gh api /user --jq .login 2>/dev/null || true)"
if [[ -z "${LOGIN}" ]]; then
  echo "GitHub認証を確認できませんでした。gh auth login を実行してください。"
  exit 1
fi
if ! gh api /repos/mochizukishinshin/marugameseiko --jq .full_name >/dev/null 2>&1; then
  echo "対象リポジトリの読み取り権限を確認できません。"
  exit 1
fi
CAN_PUSH="$(gh api /repos/mochizukishinshin/marugameseiko --jq '.permissions.push' 2>/dev/null || echo false)"
if [[ "$CAN_PUSH" != "true" ]]; then
  echo "現在のGitHubアカウント (${LOGIN}) は閲覧のみで、記事の承認・予約に必要な書き込み権限がありません。"
  echo "リポジトリ所有者 mochizukishinshin に、Settings → Collaborators → Add people から ${LOGIN} を招待してもらい、招待を承諾してください。"
  echo "その後このスクリプトを再実行してください。"
  exit 1
fi
# Bring the local review screen up to date on every launch when this is a clean clone.
# Never overwrite the administrator's uncommitted changes, and never force-reset.
if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  REMOTE="$(git remote get-url origin 2>/dev/null || true)"
  if [[ "$REMOTE" == *mochizukishinshin/marugameseiko* ]]; then
    if [[ -z "$(git status --porcelain --untracked-files=no 2>/dev/null)" ]]; then
      if git pull --ff-only --quiet; then
        echo "管理プログラムを最新版に更新しました。"
      else
        echo "自動更新に失敗しました。現在のファイルで起動します。必要に応じてgit pullを確認してください。"
      fi
    else
      echo "Mac内に編集中のファイルがあるため自動更新をスキップしました。"
    fi
  fi
fi
echo "ログイン確認: ${LOGIN}（書き込み権限あり）"
echo "ブラウザで次のURLを開いてください:"
echo "  http://127.0.0.1:4187/admin/"
echo "このターミナルを閉じると、管理画面は停止します。予約公開処理は停止しません。"
echo
node scripts/local-blog-admin.mjs
