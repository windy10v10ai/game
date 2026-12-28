"""Compare an item's AbilityValues with its direct materials and with the vanilla items at the bottom of
the recipe tree. Usage, from the repo root: python -I <this file> item_sacred_six_vein [item_...]

Values are matched by KV field name only. Fields that mean the same thing under another name
(armlet "unholy_*", hand of group "attack_speed", "_stats" tooltips) must be added up by hand.
Every recipe of the item is listed. Nested materials are expanded through their first recipe.
"""
import re
import sys
from pathlib import Path

NPC = Path('game/scripts/npc')
FILES = ['items_override', 'items_custom', 'items_artifact', 'items_clone', 'items_treasure']


def parse(path):
    text = re.sub(r'//[^\n]*', '', path.read_text(encoding='utf-8-sig', errors='ignore'))
    root, key = {}, None
    stack = [root]
    for word, brace in re.findall(r'"([^"]*)"|([{}])', text):
        if brace == '{':
            child = {}
            stack[-1][key] = child
            stack.append(child)
            key = None
        elif brace == '}':
            if len(stack) > 1:
                stack.pop()
            key = None
        elif key is None:
            key = word
        else:
            stack[-1][key] = word
            key = None
    return {k: v for top in root.values() if isinstance(top, dict) for k, v in top.items() if isinstance(v, dict)}


def load():
    reference = max(Path('docs/reference').glob('7.*'), key=lambda p: (float(p.name.rstrip('abcdefghij')), p.name))
    vanilla = parse(reference / 'items.txt')
    items = dict(vanilla)
    for name in FILES:
        for k, v in parse(NPC / f'npc_{name}.txt').items():
            items[k] = {**items.get(k, {}), **v}
    recipes = {}
    for k, v in items.items():
        needs = v.get('ItemRequirements')
        if isinstance(needs, dict) and needs:
            rows = [[p.strip('* ') for p in row.split(';') if p.strip('* ')] for row in needs.values()]
            recipes[v.get('ItemResult', 'item_' + k[len('item_recipe_'):])] = (k, rows)
    return vanilla, items, recipes


def values(item):
    out = {}
    for k, v in (item.get('AbilityValues') or {}).items():
        v = v.get('value') if isinstance(v, dict) else v
        numbers = re.findall(r'-?\d+(?:\.\d+)?', v or '')
        if numbers and float(numbers[-1]):
            out[k] = float(numbers[-1])
    return out


def total(parts):
    out = {}
    for part in parts:
        for k, v in part.items():
            out[k] = out.get(k, 0) + v
    return out


def main(names):
    vanilla, items, recipes = load()

    def cost(name):
        if name not in recipes:
            return int(items.get(name, {}).get('ItemCost') or 0)
        return recipe_cost(name, recipes[name][1][0])

    def recipe_cost(name, parts):
        return int(items[recipes[name][0]].get('ItemCost') or 0) + sum(map(cost, parts))

    def bottom(name):
        if name in vanilla or name not in recipes:
            return [name]
        return [leaf for part in recipes[name][1][0] for leaf in bottom(part)]

    for name in names:
        rows = recipes[name][1]
        now = values(items[name])
        for number, parts in enumerate(rows, 1):
            leaves = [leaf for part in parts for leaf in bottom(part)]
            print(f'\n{name}  recipe {number}/{len(rows)}  cost {recipe_cost(name, parts)}')
            print('materials:', ', '.join(f'{p} {cost(p)}' for p in parts))
            print('bottom   :', ', '.join(leaves))
            direct = total(values(items.get(p, {})) for p in parts)
            base = total(values(vanilla.get(p) or items.get(p, {})) for p in leaves)
            print(f'{"field":34}{"now":>9}{"materials":>11}{"now/mat":>9}{"bottom":>9}{"now/bot":>9}')
            for k in now:
                row = [direct.get(k), base.get(k)]
                cells = [(f'{v:g}', f'{now[k] / v:.0%}') if v else ('-', '-') for v in row]
                print(f'{k:34}{now[k]:>9g}{cells[0][0]:>11}{cells[0][1]:>9}{cells[1][0]:>9}{cells[1][1]:>9}')


main(sys.argv[1:])
