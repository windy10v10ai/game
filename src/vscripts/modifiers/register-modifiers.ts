import { BotBaseAIModifier } from '../ai/hero/bot-base';
import { tinker_ai_modifier } from '../ai/hero/hero-tinker';
import {
  modifier_attack_landed_event_listener,
  modifier_damage_event_listener,
  modifier_modifier_added_event_listener,
} from '../modules/modifier-event/modifier-event-listener';
import { modifier_debug_invulnerable } from './debug/modifier_debug_invulnerable';
import { modifier_debug_manual_control } from './debug/modifier_debug_manual_control';
import { modifier_treasure_chest } from './global/modifier_treasure_chest';
import { modifier_treasure_courier } from './global/modifier_treasure_courier';
import {
  property_aoe_bonus_constant_stacking,
  property_attack_range_bonus,
  property_cast_range_bonus_stacking,
  property_ignore_movespeed_limit,
  property_lifesteal,
  property_slow_immune,
  property_spell_lifesteal,
  property_status_resistance_stacking,
} from './property/property_declare';

const PROPERTY_SCRIPT_PATH = 'modifiers/property/property_declare';

export function RegisterModifiers() {
  // AI modifier 会同步到客户端，不登记的话客户端每次同步都报 unknown modifier type
  LinkLuaModifier(BotBaseAIModifier.name, 'ai/hero/bot-base', LuaModifierMotionType.NONE);
  LinkLuaModifier(
    modifier_treasure_chest.name,
    'modifiers/global/modifier_treasure_chest',
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    modifier_treasure_courier.name,
    'modifiers/global/modifier_treasure_courier',
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(tinker_ai_modifier.name, 'ai/hero/hero-tinker', LuaModifierMotionType.NONE);
  // 客户端要认得它，调试面板的免伤开关才能读到单位身上的状态
  LinkLuaModifier(
    modifier_debug_invulnerable.name,
    'modifiers/debug/modifier_debug_invulnerable',
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    modifier_debug_manual_control.name,
    'modifiers/debug/modifier_debug_manual_control',
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    modifier_damage_event_listener.name,
    'modules/modifier-event/modifier-event-listener',
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    modifier_modifier_added_event_listener.name,
    'modules/modifier-event/modifier-event-listener',
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    modifier_attack_landed_event_listener.name,
    'modules/modifier-event/modifier-event-listener',
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    property_cast_range_bonus_stacking.name,
    PROPERTY_SCRIPT_PATH,
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    property_status_resistance_stacking.name,
    PROPERTY_SCRIPT_PATH,
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(
    property_attack_range_bonus.name,
    PROPERTY_SCRIPT_PATH,
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(property_lifesteal.name, PROPERTY_SCRIPT_PATH, LuaModifierMotionType.NONE);
  LinkLuaModifier(property_spell_lifesteal.name, PROPERTY_SCRIPT_PATH, LuaModifierMotionType.NONE);
  LinkLuaModifier(
    property_ignore_movespeed_limit.name,
    PROPERTY_SCRIPT_PATH,
    LuaModifierMotionType.NONE,
  );
  LinkLuaModifier(property_slow_immune.name, PROPERTY_SCRIPT_PATH, LuaModifierMotionType.NONE);
  LinkLuaModifier(
    property_aoe_bonus_constant_stacking.name,
    PROPERTY_SCRIPT_PATH,
    LuaModifierMotionType.NONE,
  );
}
