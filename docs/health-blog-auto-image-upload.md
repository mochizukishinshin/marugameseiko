# AI画像 → GitHub 直接保存（ユーザーの手動作業なし）

## 目的
ChatGPT画像生成で作った表紙・本文挿絵を、**ユーザーにファイルのダウンロードやアップロードを依頼せず**、GitHubの承認待ちブランチへ実バイナリとして登録する。

## 2026-12-11 実証済み
転倒予防の記事の3枚の生成画像を、以下の手順で `health-blog-draft/20261211-three-article-test` に保存した。
- 表紙：`2026-12-test-home-fall-prevention-cover.webp`
- 本文挿絵：`2026-12-test-home-fall-prevention-floor.webp`
- 本文挿絵：`2026-12-test-home-fall-prevention-night.webp`

画像は既存のChatGPT生成PNGを高品質WebP（1440px、品質68）に圧縮した**同じ構図の画像**。ファイル内容のGit Blob SHAを実際に照合した。画像の新規生成なし。

## 再現可能な自動アップロード手順

1. 最初に `docs/health-blog-image-standard.md` を全文読む。ChatGPT画像生成を利用し、1記事表紙1枚＋本文挿絵1〜2枚を作る。1画像1テーマで、見出し・captionはHTMLに置く。
2. 生成した画像が実行環境の `/mnt/data` にあるか検証。Python/PillowでWebPへ縮小・圧縮し、画像の自然な縦横比を維持（表紙1440px程度、本文900〜1440px程度）。危険な構図や不自然な手指がないことを実画像で確認。
3. Pythonで各WebPを `base64.b64encode(path.read_bytes()).decode()` とし、転送用の一時的なUTF-8テキストファイル `/mnt/data/_tmp-gh-<slug>-<role>.b64` に書き出す。データを複数行に分割してもよい。
4. `functions.exec` 内の `tools.files__manage_library` を用いて、その一時テキストファイルだけをLibraryへ `upload`（`container_path`）し、戻された`file_id`を保存する。これは自動処理であり、ユーザー操作は不要。Libraryは一時的な中継として使う。
5. 同じ `functions.exec` 内で `tools.files__read({read:[{ref_id:fileId,mode:'full'}]})` を行い、`result.results[0].content` のテキストを連結し空白文字を除去。**その文字列を表示せず**、`tools.mcp__GitHub__create_blob({repository_full_name:'mochizukishinshin/marugameseiko',content:base64,encoding:'base64',link_id:<mochizukishinshin接続ID>})` に直接渡す。GitHubに画像データのBlobが作成される。この方法ならチャット本文に巨大なbase64文字列をコピーしない。
6. 画像を配置する承認待ちブランチの最新commitの `tree.sha` と `commit.sha` をGitHubから取得し、`create_tree` に各画像の `path,mode:'100644',type:'blob',sha` をまとめて渡す。`create_commit` で親SHAを指定し、`update_ref` でブランチをfast-forwardする（`expected_sha` を使う）。公開用 `main` を動かしてはいけない。
7. 実際にGitのBlob SHA（`sha1('blob '+size+'\\0'+binary)`）と、画像のGitHub Blob SHAを照合する。画像を閲覧できるか確認したあと、記事JSONの `image`, `imageFilename`, `imageStatus` と `images[].src` を保存して `ready` にする。
8. 人間の承認待ちPRを作り、プレビューに3枚を表示する。**本人が公開日を選んで承認するまでは、原稿をmainに承認済みとして移さない**。
9. 中継に使ったLibraryの一時ファイルは `files__manage_library({operations:[{operation:'delete',target:{kind:'file',library_file_id:...}}]})` で削除する。元の生成PNGは必要に応じて作業環境に置いてよい。
10. GitHub Actionsのブログ検証と画像配置チェックが成功しているか確認する。未確認の項目について「完成」と報告しない。

## 重要
- 以上は **ChatGPTのツールからGitHubへ画像を渡す実際に検証済みの経路** である。記事作成タスクが動く環境で画像生成・Python・Files・GitHubの各ツールが使えることが前提。
- 利用できないツールがある環境では、原稿を未承認にし、代替の低品質SVGでごまかさない。GitHubへの画像転送の失敗をユーザーに肩代わりさせない。
- リポジトリ名は `mochizukishinshin/marugameseiko` に統一し、旧所有者 `marumarukamekame` を新規登録先に使用しない。
