# Windy10v10AI

[<img src="docs/images/cover.jpg" width="100%" alt="Windy10v10AI, 10v10 Dota 2 custom game against bots">](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

English | [简体中文](docs/README_ZH.md) | [日本語](docs/README_JA.md) | [Русский](docs/README_RU.md)

Grab your friends for a 10v10 Dota 2 custom game against bots. The bots group up to push towers and fall back to defend when their base is under attack. Pick your own difficulty, or jump in solo. Actively updated since 2020.

[![Play on Steam](https://img.shields.io/badge/Play_on_Steam-588a1b?style=for-the-badge&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

Links: [Website](https://windy10v10ai.com), [Feedback](https://windy10v10ai.com/feedback), [Discord](https://discord.com/invite/MfawtDpxks)

## 📊 Project Status

[![added on Steam](https://img.shields.io/steam/subscriptions/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=added%20on%20Steam&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)
[![game updates: 660+](https://img.shields.io/badge/game%20updates-660%2B-588a1b?style=for-the-badge&labelColor=1b2838)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)
[![last update](https://img.shields.io/steam/update-date/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=last%20update)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)

[![Test](https://github.com/windy10v10ai/game/actions/workflows/test.yml/badge.svg)](https://github.com/windy10v10ai/game/actions/workflows/test.yml)
[![TypeScript](https://img.shields.io/github/languages/top/windy10v10ai/game?logo=typescript&logoColor=white&color=3178c6)](https://github.com/windy10v10ai/game/tree/develop/src)
[![Commits](https://img.shields.io/github/commit-activity/t/windy10v10ai/game)](https://github.com/windy10v10ai/game/commits)
[![Contributors](https://img.shields.io/github/contributors/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/graphs/contributors)
[![Stars](https://img.shields.io/github/stars/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/stargazers)

## Gameplay

- **Ability Draft**: At the start of each match, roll abilities from other heroes and pick your favorites. The same hero plays differently every game.
- **Awakening**: Open treasure chests for a chance to find an Awakening Stone, upgrading one of your abilities into a stronger awakened version for the match.
- **Progression**: Earn points after every match to upgrade hero attributes or permanently awaken your favorite heroes. Daily tasks give extra rewards along the way.
- **Multiplayer**: Host a room with the launcher and invite friends to play together.

## Project Overview

The game is written in TypeScript: game logic compiles to Lua to run inside Dota 2, and the in-game UI uses React. Player profiles, points and match data live on Firebase, and both the website and the launcher connect to the same backend.

<img src="docs/images/architecture-en.svg" width="100%" alt="Windy10v10AI system architecture">

| Repository | Scope |
|---|---|
| [game](https://github.com/windy10v10ai/game) | The Dota 2 custom game: abilities, items, bot AI, in-game UI and localization |
| [firebase](https://github.com/windy10v10ai/firebase) | Website (`web/`), backend API (`api/`) and launcher (`launcher/`) |
| [anime](https://github.com/windy10v10ai/anime) | Anime edition, published as a separate Workshop map |

See [Architecture and Repositories](docs/architecture.md) for the full repository guide, cross-repo changes and in-game data flow.

## AI-Driven Development

People decide what to build, approve the design and play-test the result. AI writes the code, tests it live in Dota 2, opens pull requests and reviews each other's work. The repository ships with rules and skills for AI tools, ready to use out of the box in Claude Code. [Full workflow](docs/ai-workflow.md)

[<img src="docs/images/ai-overview-en.svg" width="100%" alt="AI-assisted development workflow overview">](docs/ai-workflow.md)

## Technical Highlights

- **Team-fighting bots**: Bots play 45 heroes, handling hero picks, item builds, spell casting, and deciding when to push or defend. [Bot AI](src/vscripts/ai)
- **TypeScript from game to website**: Game logic, in-game UI, backend API and website all share TypeScript, with game logic compiled to Lua. [Game source](src)
- **Data-driven balance**: Match stats and item builds are written to BigQuery so buffs and nerfs follow real win rates and pick rates. [Data tables](https://github.com/windy10v10ai/firebase/tree/develop/bigquery)
- **Custom launcher**: Hosts a local dedicated server to reduce late-game lag, connects friends directly when possible with relay fallback, and runs on Windows and macOS. [Launcher](https://github.com/windy10v10ai/firebase/tree/develop/launcher)

## Contributors

[![Contributors](https://contrib.rocks/image?repo=windy10v10ai/game)](https://github.com/windy10v10ai/game/graphs/contributors)

### Contributing

Follow [Get Started](#get-started) to set up your environment. Tweaking an ability number, fixing a translation, or adding a test are all great first pull requests. You don't need to be an experienced coder either — the repository includes rules for AI tools that can help you make changes.

Contributors who make meaningful contributions may be gifted a 10v10 membership as a thank-you. See the [contributing guidelines](.github/CONTRIBUTING.md) for details.

## Get Started

**OS requirement**: `Windows 10/11`. Recommended tools: [GitHub Desktop](https://desktop.github.com/), [VS Code](https://code.visualstudio.com/), [Source 2 Viewer](https://valveresourceformat.github.io/).

### 1. Install Dota 2 and Workshop Tools

Install Dota 2 and [Dota 2 Workshop Tools](https://developer.valvesoftware.com/wiki/Dota_2_Workshop_Tools/Installing_and_Launching_Tools).

**What success looks like**: You can launch Dota 2 in Workshop Tools mode from Steam.

### 2. Fork, clone, and install Node.js

Fork this repository on GitHub and clone it locally. **It must be on the same hard drive partition as Dota2.**

Install [Node.js](https://nodejs.org/). The required version is pinned in [`.nvmrc`](.nvmrc) (`v24`). We recommend installing Node with [nvm-windows](https://github.com/coreybutler/nvm-windows/releases). Run in PowerShell from the repository root (`nvm-windows` does not read `.nvmrc` directly, so pipe its content in via `$(Get-Content .nvmrc)`):

```powershell
# set/update node version
nvm install $(Get-Content .nvmrc)
nvm use $(Get-Content .nvmrc)
```

**What success looks like**: `node -v` prints `v24` (the exact version in `.nvmrc`).

> [!WARNING]
> `npm install` moves this repository's `game` and `content` folders into Dota 2's `dota_addons` directory and replaces them here with directory links. If directories with the same name already exist there, the installer asks whether to delete them: entering `y` deletes the existing files in `dota_addons`, and entering `n` aborts the install. If you have set this up before, back up those two folders in Dota 2 first.

### 3. Install dependencies

Run in the repository root directory:

```bash
npm install
```

**What success looks like**: The output prints two `Linked` lines (or `Skipping` if the folders are already linked).

### 4. Start dev tools and build

Run in Windows PowerShell or cmd:

```bash
npm run start
```

**What success looks like**: Both Panorama and Lua builds finish with no errors, and Dota 2 opens directly into hero selection. If Dota 2 is already running, the script does not launch another instance; run `dota_launch_custom_game windy10v10ai dota` in VConsole to enter the map.

For VConsole commands, PNG compilation and troubleshooting, see [Development Reference and Troubleshooting](docs/development.md).

### Expected local behavior

Forks do not include backend API keys, and you can still launch and play a match normally. When player profiles cannot be fetched from the backend, the game falls back to bundled offline data (membership, attributes and awakenings may lag behind live servers), and match settlement will not be saved. This is normal for local development.

### AI Agents (Optional)

The repo ships rules and skills for AI coding agents:

| Agent | Setup |
|---|---|
| Claude Code | Reads `.claude/` (rules and skills) out of the box |
| Codex and other agents | Read `AGENTS.md`; run `npm run skills:link` once to expose the skills under `.agents/skills` |

Recommend installing the [GitHub CLI](https://cli.github.com/) and running `gh auth login`, so agents can create pull requests and manage issues for you.

### Dota2 Reference Files (Optional)

Some development tasks (editing ability/item KV, localization, AI tuning) reference the vanilla Dota 2 files under `docs/reference/<version>/`. This directory is git-ignored, so you need to build it yourself with [Source 2 Viewer](https://valveresourceformat.github.io/): open `dota 2 beta/game/dota/pak01_dir.vpk` and extract the `scripts/npc/` folder together with the two localization files `abilities_english.txt` and `abilities_schinese.txt` into `docs/reference/<version>/`.

## Project Structure

| Directory | Contents |
|---|---|
| `src/vscripts/` | Game logic in TypeScript, compiled to Lua. Includes abilities, items, modifiers, modules, AI and API calls. |
| `src/panorama/` | UI in React + TypeScript |
| `src/common/` | Type declarations shared by VScripts and Panorama (net tables, custom events, DTOs) |
| `src/scripts/` | Node helper scripts (launch, install, lint checks, bot analysis, ...) behind the `npm run` commands |
| `game/` | Synced with `dota 2 beta/game/dota_addons/<addon>`: NPC KV files (`game/scripts/npc/`), localization (`game/resource/`), and compiled Lua |
| `content/` | Synced with `dota 2 beta/content/dota_addons/<addon>`: Panorama sources other than scripts (xml, less, images), maps, particles and sounds |
| `assets/` | Editable art sources (psd, sai2) kept for reference |
| `docs/` | Documentation: translated READMEs, architecture and data flow, AI workflow, development reference, and vanilla Dota 2 reference files you extract yourself (`reference/`, git-ignored) |
| `.claude/` | Claude Code configuration and project skills (see [AI Agents](#ai-agents-optional)) |

Each of `src/vscripts/`, `src/panorama/`, `game/scripts/npc/` and `game/resource/` has its own `CLAUDE.md` with the rules for that layer.

## References

This project is based on the ModDota template and x-template.

- [ModDota TypeScriptAddonTemplate](https://github.com/ModDota/TypeScriptAddonTemplate) (sample modifiers and abilities: [src/vscripts](https://github.com/ModDota/TypeScriptAddonTemplate/tree/master/src/vscripts))
- [X-Template](https://github.com/XavierCHN/x-template)
- [TypeScript for VScripts](https://typescripttolua.github.io/) and [TypeScript Introduction](https://moddota.com/scripting/Typescript/typescript-introduction/)
- [TypeScript for Panorama](https://moddota.com/panorama/introduction-to-panorama-ui-with-typescript)
- [React in Panorama tutorial](https://moddota.com/panorama/react)

## Activity

![Alt](https://repobeats.axiom.co/api/embed/9528af5cb8e8d8b5f560ac532a775439dcf11b57.svg "Repobeats analytics image")

[![Star History Chart](https://api.star-history.com/svg?repos=windy10v10ai/game&type=Date)](https://star-history.com/#windy10v10ai/game&Date)

![](https://api.moedog.org/count/@windybirth.readme)

## License

Licensed under the **GNU GPL v3** ([`LICENSE`](LICENSE)), with a Steam/Workshop
distribution exception and notes on prior MIT releases in
[`LICENSE.EXCEPTIONS.md`](LICENSE.EXCEPTIONS.md).
