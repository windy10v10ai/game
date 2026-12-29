# Architecture and Repositories

English | [简体中文](architecture_ZH.md)

## Overview

The Dota 2 custom game is written in TypeScript: game logic compiles to Lua (VScripts), and the in-game UI runs on React (Panorama). Player profiles, points, match data, the website and the launcher all connect to the same backend on Firebase.

<img src="images/architecture-en.svg" width="100%" alt="Windy10v10AI system architecture">

## Which repository to edit

| What you want to change | Repository | Tech stack |
|---|---|---|
| Abilities, items, bot AI, in-game UI, game translations | [game](https://github.com/windy10v10ai/game) | TypeScript, React, KV |
| Website pages and website translations | `web/` in [firebase](https://github.com/windy10v10ai/firebase) | Next.js |
| APIs for points, memberships, daily tasks and leaderboards | `api/` in firebase | NestJS, Firestore |
| Launcher and multiplayer rooms | `launcher/` in firebase | C#, plus a native macOS UI |
| Anime edition | [anime](https://github.com/windy10v10ai/anime) | Same as game, separate Workshop map |

## Changes that span both repositories

- **Match settlement fields**: Both repos keep their own definitions and stay aligned manually. Deploy the backend first.
- **New backend APIs called from in-game**: Besides the endpoint itself, add a relay route for in-game clients.
- **Adding or editing abilities, items, or awakenings**: Run `npm run game:sync` inside `web/` to update the website wiki. Both repos need to sit in the same parent folder, and the game repo needs the extracted vanilla Dota 2 files, so the maintainer usually runs it after the game change is merged.
- **Game logs and room state read by the launcher**: Both sides share an agreed format.

## In-game data flow

Inside Dota 2, the UI (Panorama) and game logic (VScripts) talk to each other through custom game events and Net Tables. When a player interacts with the UI, Panorama sends a custom event to VScripts. VScripts validates and updates the state, writes it back to a Net Table, and the UI refreshes automatically. Backend requests are sent by a hidden HTML panel in the UI on behalf of the server.

The shared type definitions for both layers live in [`src/common/events.d.ts`](../src/common/events.d.ts) and [`src/common/net_tables.d.ts`](../src/common/net_tables.d.ts).

<img src="images/data-flow-en.svg" width="100%" alt="In-game data flow between Panorama UI, VScripts logic and backend API">
