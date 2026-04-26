# リユニエ世界図書館

『三姉妹とリユニエの星環』の世界観・キャラクター・地区・精霊をまとめたβ版ワールドアーカイブです。

## Copyright

© 2026 ケミパパ / 三姉妹とリユニエの星環. All rights reserved.

本リポジトリ内の文章、画像、キャラクター設定、世界観設定、固有名詞、イラスト、データファイルの無断転載、再配布、二次利用を禁じます。

This repository is not open source.  
Unauthorized reproduction, redistribution, or derivative use of the text, images, character settings, worldbuilding materials, and data files is prohibited.


# 三姉妹とリユニエの星環 特設ページβ rev5

rev5は、rev4のワールドアーカイブ機能を残しつつ、公開用の「新刊特設ページ」風に整えた版です。

## rev5で追加したもの

- ファーストビューを特設ページ風に整理
  - キャッチコピー
  - メインビジュアル枠
  - 本編を読む / あらすじ / 世界観 / 作者SNSへの導線
- STORY セクション
  - 300〜500字程度のあらすじ
  - テーマタグ
- READ セクション
  - note
  - 小説家になろう
  - カクヨム
  - ノベプラ
- CHARACTER セクション
  - 三姉妹の入口カード
- AUTHOR セクション
  - 作者プロフィール
  - SNS・投稿サイトリンク
- ARCHIVE の位置づけを「星環写本資料庫 / 世界設定カード」に変更

## URLを設定する場所

`data.js` の冒頭にある `siteConfig` を編集します。

```js
const siteConfig = {
  title: "三姉妹とリユニエの星環",
  tagline: "...",
  mainVisual: "./assets/illustrations/placeholder-sisters.svg",
  readLinks: [
    { label: "note", url: "ここにURL" }
  ],
  author: {
    links: [
      { label: "X", url: "ここにURL" }
    ]
  }
}
```

URLが空欄のものは、画面上では「URL未設定」と表示されます。

## メインビジュアルを差し替える方法

1. `assets/illustrations/` に画像を入れます。
2. `data.js` の `siteConfig.mainVisual` を変更します。

例：

```js
mainVisual: "./assets/illustrations/sisters-keyvisual.png"
```

## 地区背景を差し替える方法

rev4と同じです。`data.js` の `districts` 配列で `image` を変更します。

```js
image: "./assets/illustrations/ruzea-district.png"
```

## GitHub Pagesで公開する場合

1. GitHubに新しいリポジトリを作成します。
2. このフォルダの中身をアップロードします。
3. Settings → Pages → Deploy from a branch を選びます。
4. Branch を `main`、folder を `/root` にします。
5. 数分後にURLが発行されます。

## 次のおすすめ作業

1. `siteConfig` に実URLを入れる
2. メインビジュアルを差し替える
3. noteやXでβ版公開告知
4. 必要に応じて README を自分用に追記
