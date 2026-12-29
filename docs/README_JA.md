# Windy10v10AI

[<img src="images/cover.jpg" width="100%" alt="Windy10v10AI：ボットと対戦する 10v10 の Dota 2 カスタムゲーム">](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

[English](../README.md) | [简体中文](README_ZH.md) | 日本語 | [Русский](README_RU.md)

Windy10v10AI は、プレイヤーがチームを組んでボットと 10v10 で対戦する Dota 2 カスタムゲームです。ソロプレイと難易度選択に対応しています。このリポジトリでは、ゲームロジック、ボット AI、UI、バランス設定、ローカライズなど、ゲーム本体のソースコードを管理しています。

[![Steam でプレイ](https://img.shields.io/badge/Steam_%E3%81%A7%E3%83%97%E3%83%AC%E3%82%A4-588a1b?style=for-the-badge&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

リンク：[公式サイト](https://windy10v10ai.com) / [フィードバック](https://windy10v10ai.com/feedback) / [Discord](https://discord.com/invite/MfawtDpxks)

## 📊 プロジェクト状況

[![Steam 累計追加人数](https://img.shields.io/steam/downloads/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=Steam%20%E7%B4%AF%E8%A8%88%E8%BF%BD%E5%8A%A0%E4%BA%BA%E6%95%B0&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)
[![アップデート: 660+ 回](https://img.shields.io/badge/%E3%82%A2%E3%83%83%E3%83%97%E3%83%87%E3%83%BC%E3%83%88-660%2B%20%E5%9B%9E-588a1b?style=for-the-badge&labelColor=1b2838)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)
[![最終更新](https://img.shields.io/steam/update-date/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=%E6%9C%80%E7%B5%82%E6%9B%B4%E6%96%B0)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)

[![Test](https://github.com/windy10v10ai/game/actions/workflows/test.yml/badge.svg)](https://github.com/windy10v10ai/game/actions/workflows/test.yml)
[![Built with Claude Code](https://img.shields.io/badge/built%20with-Claude%20Code-d97757?logo=claude&logoColor=white)](ai-workflow.md)
[![Merged PRs](https://img.shields.io/github/issues-search/windy10v10ai/game?query=is%3Apr%20is%3Amerged&label=merged%20PRs&color=8250df)](https://github.com/windy10v10ai/game/pulls?q=is%3Apr+is%3Amerged)
[![Commits per month](https://img.shields.io/github/commit-activity/m/windy10v10ai/game?label=commits&color=0969da)](https://github.com/windy10v10ai/game/pulse/monthly)
[![Contributors](https://img.shields.io/github/contributors/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/graphs/contributors)
[![Stars](https://img.shields.io/github/stars/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/stargazers)

## ゲームの特徴

- **スキル抽選**：試合開始時に他のヒーローのスキルがランダムに提示され、好きなものを選んで組み込めます。同じヒーローでも試合ごとに違った戦い方が楽しめます。
- **覚醒**：宝箱を開けると確率で「覚醒石」が手に入り、その試合中、スキルのひとつをより強力な覚醒版へアップグレードできます。
- **育成とやり込み**：試合ごとにポイントを獲得できます。累計ポイントが増えるほど割り振れるステータスポイントも増え、ポイントを使ってヒーローを永久覚醒させることもできます。デイリータスクでも追加報酬が手に入ります。
- **マルチプレイ**：専用ランチャーでルームを作り、フレンドを招待すればすぐに一緒に遊べます。

## プロジェクト構成

ゲーム本体は TypeScript で書かれており、ゲームロジックは Lua にコンパイルされて Dota 2 上で動作し、ゲーム内 UI には React を使っています。プレイヤーデータやポイント、試合履歴は Firebase で管理しており、公式サイトやランチャーも同じバックエンドにつながっています。

<img src="images/architecture-ja.svg" width="100%" alt="Windy10v10AI の全体構成図">

| リポジトリ | 担当範囲 |
|---|---|
| [game](https://github.com/windy10v10ai/game) | Dota 2 カスタムゲーム本体：スキル、アイテム、ボット AI、ゲーム内 UI、ローカライズ |
| [firebase](https://github.com/windy10v10ai/firebase) | 公式サイト（`web/`）、バックエンド API（`api/`）、ランチャー（`launcher/`） |
| [anime](https://github.com/windy10v10ai/anime) | アニメ版（別の Steam Workshop マップとして公開） |

各リポジトリの詳細な役割や、リポジトリをまたぐ変更、ゲーム内のデータフローについては、[アーキテクチャとリポジトリ構成](architecture.md)（英語）をご覧ください。

## AI 駆動開発

何を作るかの決定、設計の承認、ゲーム内でのテストプレイは人が担当します。AI はコードを書き、Dota 2 上で動作を確認して PR を作成し、別の AI がレビューします。リポジトリには AI ツール向けのルールやスキルが同梱されており、Claude Code で開けばそのまま使えます。[開発フローの詳細](ai-workflow.md)（英語）

[<img src="images/ai-overview-ja.svg" width="100%" alt="AI 駆動開発フローの概要">](ai-workflow.md)

## 技術的な見どころ

- **集団戦をこなすボット**：ボットは 45 体のヒーローを扱い、ピック、アイテムビルド、スキル使用に加え、状況に応じたプッシュや防衛の判断まで行います。[ボット AI](../src/vscripts/ai)
- **ゲームから公式サイトまで TypeScript で統一**：ゲームロジック、ゲーム内 UI、バックエンド API、公式サイトをすべて TypeScript で開発し、ゲームロジックは Lua へコンパイルしています。[ゲームソースコード](../src)
- **実戦データに基づくバランス調整**：試合の戦績やアイテムビルドを BigQuery に記録し、実際の勝率や採用率を見ながら上方・下方修正を判断しています。[データテーブル](https://github.com/windy10v10ai/firebase/tree/develop/bigquery)
- **自作ランチャー**：ローカルで専用サーバーを立てることで試合終盤のラグを軽減し、フレンドとのマルチプレイでは直接接続を優先しつつ、つながらない場合はリレー経由に切り替えます。Windows と macOS に対応しています。[ランチャー](https://github.com/windy10v10ai/firebase/tree/develop/launcher)

## コントリビュート

開発環境のセットアップ手順は英語 README の [Get Started](../README.md#get-started) を参照してください。スキルの数値調整、翻訳の修正、テストの追加などは最初の PR としても取り組みやすいテーマです。プログラミング経験が浅くても大丈夫です。リポジトリに含まれる AI 向けルールを使えば、変更作業を AI に手伝ってもらえます。

プロジェクトに一定の貢献をいただいた方には、感謝の気持ちとしてメンテナーの判断により 10v10 メンバーシップを贈ることがあります。詳しくは[コントリビュートガイド](../.github/CONTRIBUTING.md)（英語）をご覧ください。

[![Contributors](https://contrib.rocks/image?repo=windy10v10ai/game)](https://github.com/windy10v10ai/game/graphs/contributors)

## ライセンス

**GNU GPL v3**（[`LICENSE`](../LICENSE)）のもとで公開しています。Steam / Workshop での配布に関する例外規定や、過去の MIT ライセンス版についての補足は [`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md) をご確認ください。
