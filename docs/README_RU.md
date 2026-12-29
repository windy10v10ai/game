# Windy10v10AI

[<img src="images/cover.jpg" width="100%" alt="Windy10v10AI — пользовательская карта Dota 2 в формате 10 на 10 против ботов">](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

[English](../README.md) | [简体中文](README_ZH.md) | [日本語](README_JA.md) | Русский

Windy10v10AI — пользовательская игра для Dota 2, в которой команда игроков сражается против ботов в формате 10 на 10. Можно играть в одиночку и выбирать сложность. В этом репозитории находится исходный код самой игры: игровая логика, ИИ ботов, интерфейс, настройки баланса и локализация.

[![Играть в Steam](https://img.shields.io/badge/%D0%98%D0%B3%D1%80%D0%B0%D1%82%D1%8C_%D0%B2_Steam-588a1b?style=for-the-badge&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

Ссылки: [Официальный сайт](https://windy10v10ai.com), [Отзыв и баг-репорт](https://windy10v10ai.com/feedback), [Discord](https://discord.com/invite/MfawtDpxks)

## 📊 Состояние проекта

[![добавили в Steam](https://img.shields.io/steam/downloads/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=%D0%B4%D0%BE%D0%B1%D0%B0%D0%B2%D0%B8%D0%BB%D0%B8%20%D0%B2%20Steam&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)
[![обновлений: 660+](https://img.shields.io/badge/%D0%BE%D0%B1%D0%BD%D0%BE%D0%B2%D0%BB%D0%B5%D0%BD%D0%B8%D0%B9-660%2B-588a1b?style=for-the-badge&labelColor=1b2838)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)
[![обновлено](https://img.shields.io/steam/update-date/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=%D0%BE%D0%B1%D0%BD%D0%BE%D0%B2%D0%BB%D0%B5%D0%BD%D0%BE)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)

[![Test](https://github.com/windy10v10ai/game/actions/workflows/test.yml/badge.svg)](https://github.com/windy10v10ai/game/actions/workflows/test.yml)
[![Built with Claude Code](https://img.shields.io/badge/built%20with-Claude%20Code-d97757?logo=claude&logoColor=white)](ai-workflow.md)
[![Merged PRs](https://img.shields.io/github/issues-search/windy10v10ai/game?query=is%3Apr%20is%3Amerged&label=merged%20PRs&color=8250df)](https://github.com/windy10v10ai/game/pulls?q=is%3Apr+is%3Amerged)
[![Commits per month](https://img.shields.io/github/commit-activity/m/windy10v10ai/game?label=commits&color=0969da)](https://github.com/windy10v10ai/game/pulse/monthly)
[![Contributors](https://img.shields.io/github/contributors/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/graphs/contributors)
[![Stars](https://img.shields.io/github/stars/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/stargazers)

## Геймплей

- **Выбор способностей**: в начале матча вам предлагают случайный набор способностей других героев, и вы выбираете нужные. Поэтому один и тот же герой каждый раз играется по-новому.
- **Пробуждение**: открывайте сундуки с сокровищами — если повезёт, выпадет Камень пробуждения, который превратит одну из ваших способностей в усиленную пробуждённую версию на этот матч.
- **Прогресс**: за каждый матч начисляются очки. Чем больше очков накоплено за всё время, тем больше очков атрибутов можно распределить. Очки также можно потратить на постоянное пробуждение героев. Дополнительные награды приносят ежедневные задания.
- **Игра с друзьями**: создайте комнату в лаунчере, позовите друзей и сразу запускайте матч.

## Устройство проекта

Игра написана на TypeScript: игровая логика компилируется в Lua и работает внутри Dota 2, а интерфейс построен на React. Профили игроков, очки и статистика матчей хранятся в Firebase — сайт и лаунчер подключены к тому же бэкенду.

<img src="images/architecture-ru.svg" width="100%" alt="Общая архитектура Windy10v10AI">

| Репозиторий | За что отвечает |
|---|---|
| [game](https://github.com/windy10v10ai/game) | Сама карта Dota 2: способности, предметы, ИИ ботов, игровой интерфейс и локализация |
| [firebase](https://github.com/windy10v10ai/firebase) | Сайт (`web/`), бэкенд API (`api/`) и лаунчер (`launcher/`) |
| [anime](https://github.com/windy10v10ai/anime) | Аниме-версия, отдельная карта в Мастерской |

Подробнее о структуре репозиториев, совместных изменениях и обмене данными в игре — в [описании архитектуры](architecture.md) (на английском).

## Разработка с ИИ

Люди решают, что делать, утверждают план и проверяют результат в живом матче. ИИ пишет код, тестирует изменения прямо в Dota 2, открывает pull request, а другой ИИ проводит ревью. В репозитории уже лежат правила и навыки для ИИ-инструментов — в Claude Code всё работает из коробки. [Полный процесс](ai-workflow.md) (на английском).

[<img src="images/ai-overview-ru.svg" width="100%" alt="Обзор процесса разработки с ИИ">](ai-workflow.md)

## Технические особенности

- **Командные боты**: боты умеют играть за 45 героев — сами выбирают героев, собирают предметы, применяют способности и решают по ситуации, идти в пуш или возвращаться на защиту. [ИИ ботов](../src/vscripts/ai)
- **Единый TypeScript от игры до сайта**: игровая логика, интерфейс, бэкенд и сайт написаны на одном языке, а логика игры компилируется в Lua. [Исходный код игры](../src)
- **Баланс по реальной статистике**: итоги матчей и сборки предметов записываются в BigQuery, так что усиления и ослабления опираются на фактический винрейт и частоту выбора. [Таблицы данных](https://github.com/windy10v10ai/firebase/tree/develop/bigquery)
- **Свой лаунчер**: поднимает локальный выделенный сервер, чтобы снизить лаги в поздней игре, соединяет друзей напрямую, а при проблемах со связью переключается на ретранслятор. Работает на Windows и macOS. [Лаунчер](https://github.com/windy10v10ai/firebase/tree/develop/launcher)

## Как помочь проекту

Инструкция по установке окружения находится в английском README — раздел [Get Started](../README.md#get-started). Подправить параметры способности, улучшить перевод или добавить тест — отличный вариант для первого PR. Большой опыт программирования не обязателен: в репозитории есть правила для ИИ-инструментов, которые помогут внести правки.

Участникам, внёсшим заметный вклад в проект, мейнтейнер может по своему усмотрению подарить подписку 10v10 в знак благодарности. Подробности — в [руководстве для участников](../.github/CONTRIBUTING.md) (на английском).

[![Contributors](https://contrib.rocks/image?repo=windy10v10ai/game)](https://github.com/windy10v10ai/game/graphs/contributors)

## Лицензия

Проект распространяется под лицензией **GNU GPL v3** ([`LICENSE`](../LICENSE)) с исключением для публикации в Steam / Мастерской и примечаниями о прежних версиях под MIT в [`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md).
