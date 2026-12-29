# Development Reference and Troubleshooting

English | [简体中文](development_ZH.md)

## VConsole Commands

> Run in Dota2 VConsole

```bash
# launch/relaunch custom game
dota_launch_custom_game windy10v10ai dota
dota_launch_custom_game windy10v10ai custom
# show game end panel
dota_custom_ui_debug_panel 7
# reload lua
script_reload
# Speeds the game up to that number
host_timescale <float>
```

## Vanilla Dota 2 files

When you edit ability or item KV, localization or bot AI, you need the vanilla Dota 2 values and text to compare against. They are not in the repository, so extract them from your own Dota 2 install with [Source 2 Viewer](https://valveresourceformat.github.io/):

1. Open `dota 2 beta/game/dota/pak01_dir.vpk`.
2. Find the `scripts/npc/` folder and the two text files `abilities_english.txt` and `abilities_schinese.txt`.
3. Extract them into `docs/reference/<version>/`, using the Dota 2 version number, for example `docs/reference/7.42/`.

Git ignores this folder. After a Dota 2 update, extract a new copy under the new version number.

## How to compile png to vtex_c

If a PNG is referenced within an XML file, it will be compiled automatically. For standalone PNG files, use the following method to compile.

1. Add png file to [`content/panorama/images`](../content/panorama/images) folder.
2. Add image to [`content/panorama/layout/custom_game/images.xml`](../content/panorama/layout/custom_game/images.xml) file.

png will be compiled to vtex_c automatically when you run `npm run start`.

## Build or launch problems

This code needs to be on the same hard drive partition as dota2.
Reinstall solve most of the problems.

```bash
rm -r ./node_modules
npm install
```

## Ability effects disappear

If the console shows an error like the one below, the ability effects will disappear. Delete the file named in the error, then restart Dota2.

```
Failed loading resource "particles/units/heroes/hero_skywrath_mage/skywrath_mage_mystic_flare_ambient.vpcf_c" (ERROR_BADREQUEST: Code error - bad request)
```
