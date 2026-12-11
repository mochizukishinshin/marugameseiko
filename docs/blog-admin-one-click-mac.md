# いざ横浜ブログ管理 - ログイン時自動起動とブラウザアクセス

## 最初の1回のみ（Mac）
1. Finderで `ダウンロード/iza-yokohama-admin` を開きます。
2. **`いざ横浜 ブログ管理.app` をダブルクリックします。** 管理プログラムが自動起動設定され、ブラウザが開きます。ターミナル操作は不要です。初回のmacOSセキュリティ画面でブロックされた場合は、FinderでアプリをControl+クリックして「開く」を選びます。アプリをゴミ箱へ移動しないでください。
   - アプリが起動しないMacのために、代替の `ブログ管理・自動起動設定.command` も用意しています。この代替はTerminalが一時的に開きますが、コマンド入力は不要です。
3. 管理画面が自動で開いたら、Chromeのブックマークに `http://127.0.0.1:4187/admin/` を保存してください。

## 2回目以降
Macへログインするとバックグラウンドで自動起動します。ブックマークから管理画面を開くだけです。毎回のTerminal操作やgit pullは不要です。起動スクリプトが安全なfast-forward更新を試みます。

## 制限
- 管理画面はMacのローカルサーバーです。Macがスリープ中・シャットダウン中・未ログインなら接続できません。
- **外部から直接アクセスできる公開Web管理画面ではありません。** GitHub Pagesには認証済みの書込みサーバーがないため、GitHubのアクセストークンを公開JavaScriptに埋め込むような危険な実装はしません。
- ログは `~/Library/Logs/iza-yokohama-blog-admin*.log` に残ります。
- 停止したいときは `launchctl bootout gui/$(id -u)/jp.izayokohama.blogadmin`、自動起動を無効にするときは `~/Library/LaunchAgents/jp.izayokohama.blogadmin.plist` を削除します（専門家向け）。
