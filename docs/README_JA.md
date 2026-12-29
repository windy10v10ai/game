# Windy10v10AI

[<img src="images/cover.jpg" width="100%" alt="Windy10v10AI：ボットと対戦する 10v10 の Dota 2 カスタムゲーム">](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

[English](../README.md) | [简体中文](README_ZH.md) | 日本語 | [Русский](README_RU.md)

フレンドと一緒に楽しめる、10v10 の対ボット Dota 2 カスタムゲームです。ボットは集団でタワーを押し込み、自陣が攻められればしっかり防衛に戻ってきます。難易度は自由に選べて、ソロでも気軽に遊べます。2020 年から継続的にアップデートしています。

[![Steam でプレイ](https://img.shields.io/badge/Steam_%E3%81%A7%E3%83%97%E3%83%AC%E3%82%A4-6a45e8?style=for-the-badge&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

リンク：[公式サイト](https://windy10v10ai.com) / [フィードバック](https://windy10v10ai.com/feedback) / [Discord](https://discord.com/invite/MfawtDpxks)

## 📊 プロジェクト状況

| 12万+ | 660+ | 7万+ | 800+ |
| :---: | :---: | :---: | :---: |
| 人が Steam で追加 | 回のアップデート（2020 年〜） | 行の TypeScript コード | 件の自動テスト |

[![Build Status](https://github.com/windy10v10ai/game/actions/workflows/test.yml/badge.svg)](https://github.com/windy10v10ai/game/actions/workflows/test.yml)
[![Release](https://img.shields.io/github/release/windy10v10ai/game)](https://github.com/windy10v10ai/game/releases)
[![License: GPL v3](https://img.shields.io/badge/license-GPLv3-blue.svg)](../LICENSE)
[![GitHub contributors](https://img.shields.io/github/contributors/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/graphs/contributors)
[![GitHub stars](https://img.shields.io/github/stars/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/stargazers)

## ゲームの特徴

- **スキル抽選**：試合開始時に他ヒーローのスキルをランダムに引き、好きなものを選んで組み込めます。同じヒーローでも毎回違った戦い方が楽しめます。
- **覚醒**：宝箱を開けると確率で「覚醒石」が手に入り、その試合中、スキルのひとつをより強力な覚醒版へアップグレードできます。
- **育成とやり込み**：試合ごとにポイントが貯まり、ヒーローのステータス強化やお気に入りヒーローの永久覚醒に使えます。デイリータスクでも追加報酬が手に入ります。
- **マルチプレイ**：専用ランチャーでルームを作り、フレンドを招待すればすぐに一緒に遊べます。

## プロジェクト構成

ゲーム本体は TypeScript で書かれており、ゲームロジックは Lua にコンパイルして Dota 2 上で動作し、ゲーム内 UI には React を使っています。プレイヤーデータやポイント、試合履歴は Firebase で管理しており、公式サイトやランチャーも同じバックエンドにつながっています。

<img src="images/architecture-ja.svg" width="100%" alt="Windy10v10AI の全体構成図">

| リポジトリ | 担当範囲 |
|---|---|
| [game](https://github.com/windy10v10ai/game) | Dota 2 カスタムゲーム本体：スキル、アイテム、ボット AI、ゲーム内 UI、ローカライズ |
| [firebase](https://github.com/windy10v10ai/firebase) | 公式サイト（`web/`）、バックエンド API（`api/`）、ランチャー（`launcher/`） |
| [anime](https://github.com/windy10v10ai/anime) | アニメ版（別の Steam Workshop マップとして公開） |

各リポジトリの詳細な役割や、リポジトリをまたぐ変更、ゲーム内のデータフローについては、[アーキテクチャとリポジトリ構成](architecture.md)（英語）をご覧ください。

## AI 駆動開発

何を作るかの決定、設計の承認、ゲーム内でのテストプレイは人が担当します。コードの実装、Dota 2 上での動作テスト、PR の作成、相互レビューは AI が進めます。リポジトリには AI ツール向けのルールやスキルが同梱されており、Claude Code で開けばそのまま使えます。[開発フローの詳細](ai-workflow.md)（英語）

[<img src="images/ai-overview-ja.svg" width="100%" alt="AI 駆動開発フローの概要">](ai-workflow.md)

## 技術的な見どころ

- **集団戦をこなすボット**：ボットは 45 体のヒーローを扱い、ピック、アイテムビルド、スキル使用に加え、状況に応じたプッシュや防衛の判断まで行います。[ボット AI](../src/vscripts/ai)
- **ゲームから公式サイトまで TypeScript で統一**：ゲームロジック、ゲーム内 UI、バックエンド API、公式サイトをすべて TypeScript で開発し、ゲームロジックは Lua へコンパイルしています。[ゲームソースコード](../src)
- **実戦データに基づくバランス調整**：試合の戦績やアイテムビルドを BigQuery に記録し、実際の勝率や採用率を見ながら上方・下方修正を判断しています。[データテーブル](https://github.com/windy10v10ai/firebase/tree/develop/bigquery)
- **自作ランチャー**：ローカルで専用サーバーを立てることで試合終盤のラグを軽減し、フレンド対戦では直接接続を優先しつつ、つながらない場合はリレー経由に切り替えます。Windows と macOS に対応しています。[ランチャー](https://github.com/windy10v10ai/firebase/tree/develop/launcher)

## コントリビューター

[![Contributors](https://contrib.rocks/image?repo=windy10v10ai/game)](https://github.com/windy10v10ai/game/graphs/contributors)

### コントリビュート方法

開発環境のセットアップ手順は英語 README の [Get Started](../README.md#get-started) を参照してください。スキルの数値調整、翻訳の修正、テストの追加などは最初の PR としても取り組みやすいテーマです。プログラミング経験が浅くても大丈夫です。リポジトリに含まれる AI 向けルールを使えば、変更作業を AI に手伝ってもらえます。

プロジェクトに一定の貢献をいただいた方には、感謝の気持ちとしてメンテナーの判断により 10v10 メンバーシップを贈ることがあります。詳しくは[コントリビュートガイド](../.github/CONTRIBUTING.md)（英語）をご覧ください。

## ライセンス

**GNU GPL v3**（[`LICENSE`](../LICENSE)）のもとで公開しています。Steam / Workshop での配布に関する例外規定や、過去の MIT ライセンス版についての補足は [`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md) をご確認ください。
