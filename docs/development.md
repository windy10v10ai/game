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
