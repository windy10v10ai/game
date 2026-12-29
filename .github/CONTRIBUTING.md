English | [简体中文](CONTRIBUTING_ZH.md)

# Contributing to Windy10v10AI

Thanks for taking the time to contribute!

This repository contains the Dota 2 custom game itself. The website, backend and launcher live in [windy10v10ai/firebase](https://github.com/windy10v10ai/firebase) — see the [firebase contributing guidelines](https://github.com/windy10v10ai/firebase/blob/develop/.github/CONTRIBUTING.md) if you want to work on those.

## Players: use the feedback page

If you are a player and want to report a problem or suggest an idea, please use the feedback page: <https://windy10v10ai.com/feedback>. Choose "Report a problem" or "Suggest an idea", pick what it relates to, and describe it in your own words. Reporting from the launcher can attach game logs, which helps us find the cause faster.

You don't need to know anything about the code, and you don't need a GitHub account.

## Contributors: use GitHub when you plan to implement it

GitHub issues and pull requests are for code changes, made by the person who will write the code:

- **Bug fixes and features**: open a pull request directly. You don't need an issue first. Give the background and goal in the pull request: what problem you want to solve and what players will notice when it is done. For numeric changes, include the exact numbers and your reasons.
- **Small fixes**: for typos, documentation and translations, one sentence in the pull request is enough.
- **Large changes, or not sure the direction fits**: you can open an [issue](https://github.com/windy10v10ai/game/issues/new/choose) to talk it over first, so you don't build something for nothing.
- **Only an idea, or you are not going to write it**: use the [feedback page](https://windy10v10ai.com/feedback) instead. The maintainer reads it and decides.
- **Going to build it, but the approach is still vague**: use `/issue-spec` in Claude Code to work it out; see the [AI development workflow](../docs/ai-workflow.md).

The maintainer builds on your pull request, adjusting or trimming it directly before merging so it stays consistent with the rest of the project. You keep the credit. Changes that don't fit the project may not be merged.

## Good ideas for a first PR

| Change | Where to start | How to verify |
|---|---|---|
| Tune numbers | Ability or item values in `game/scripts/npc/` (include your reasoning) | Play-test a match in game |
| Fix translations | English or Russian strings in `game/resource/` | `npm run lint:localization` |
| Improve docs | READMEs and `docs/` in either repository | Preview and click through links |
| Add game tests | Add edge cases following `format-stat-number.test.ts` | `npm test` |
| Add backend tests | Add cross-year cases in `date.spec.ts` in firebase | `npm test` in `api/` |
| Edit website copy | `web/messages/` in firebase | `npm test` in `web/` |

## Before you open a pull request

1. Search the existing [issues](https://github.com/windy10v10ai/game/issues) and [pull requests](https://github.com/windy10v10ai/game/pulls) to see whether someone is already working on it.
2. Give the background and goal in the pull request.

## Communication

- Join [Discord](https://discord.com/invite/MfawtDpxks)
- Questions about developing the project: [GitHub Discussions](https://github.com/windy10v10ai/game/discussions)

## Contributing Code

There are two ways to contribute code:

- Ask windy to become a member of this project, create a branch in this repository, and submit a PR.
- [Fork this project and submit a PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork)

Branch from the latest `develop`. Branch name rule:

- Work for an issue: `feature/{issue number}-{short-summary}`
- Without an issue: `feature/{short-summary}`, `fix/{short-summary}`, `docs/{short-summary}`, `chore/{short-summary}`

### Pull Requests

- Create the pull request from your branch to `develop` and fill in the template.
- If there is an issue for it, link it with `Fixes #{issue number}`.
- For interface changes, attach a screenshot.
- Say what you tested and what you did not. Unchecked items are fine, unverified claims are not.
- Before pushing, run `npm run skills:check`, `npm run prettier-check`, `npm run lint`, `npm run test` and `npm run build`.

### Never commit secrets

Do not commit API keys, tokens, passwords or personal data, and do not paste them into issues or pull requests. If you find a security problem, contact the maintainer privately on Discord instead of opening a public issue.

## Thank you for contributing

Contributors who make meaningful contributions to the project may be gifted a 10v10 membership as a thank-you. Not every PR qualifies, and whether a gift is given and how much is entirely up to the maintainer.

If you like, you can leave your Dota 2 Friend ID (your 32-bit Steam ID) in your pull request. You can copy it from the membership page in your in-game profile.

If you prefer not to share it publicly, you can message the maintainer privately on Discord instead.

## License of Contributions

This project is licensed under the **GNU GPL version 3** (with a Steam/Workshop
distribution exception — see [`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md)).

By submitting a contribution (a pull request, patch, or any other code), you
agree that:

- Your contribution is licensed to the project and its users under the GPLv3, and
- You grant the project maintainer (windy) a **perpetual, irrevocable,
  non-exclusive right to relicense your contribution under any license**,
  including more permissive licenses such as MIT.

You confirm that you have the right to grant this (the contribution is your own
work, or you are otherwise authorized to submit it). This keeps future
relicensing possible without having to track down every contributor.
