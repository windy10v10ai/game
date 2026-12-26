local function ShouldGrant(unit, itemName, excludedModifiers)
	if itemName == nil or itemName == "" then
		return false
	end
	for name in string.gmatch(excludedModifiers or "", "%S+") do
		if unit:HasModifier(name) then
			return false
		end
	end
	return true
end

function LootBundleOnSpell(keys)
	local ability = keys.ability
	local owner = keys.caster:GetPlayerOwner()
	if owner == nil then
		return
	end
	local hero = owner:GetAssignedHero()
	if hero == nil or hero:IsNull() then
		return
	end

	local pending = {}
	if ShouldGrant(hero, keys.loot_1, keys.skip_loot_1_if) then
		table.insert(pending, keys.loot_1)
	end
	if ShouldGrant(hero, keys.loot_2, keys.skip_loot_2_if) then
		table.insert(pending, keys.loot_2)
	end
	if #pending == 0 then
		return
	end

	UTIL_Remove(ability)
	for _, itemName in ipairs(pending) do
		-- Invoker's upgrade picker checks for the engine's original item name.
		local needsNativeScepter = itemName == "item_ultimate_scepter_copy" and hero:GetUnitName() == "npc_dota_hero_invoker"
		local item = CreateItem(needsNativeScepter and "item_ultimate_scepter" or itemName, owner, hero)
		if item ~= nil then
			if needsNativeScepter then
				item:SetSellable(false)
				item:SetPurchaseTime(-100)
			end
			hero:AddItem(item)
		end
	end
end

-- 直接施加物品的吞噬 modifier，不走施放指令：移动或控制会打断施放，加成随之丢失。
-- 吞噬 modifier 定义在物品 KV 里，需要用对应物品当 ability；物品要过一帧才同步到客户端，
-- 同一帧施加的 buff 在状态栏找不到来源物品，不显示图标
local function ConsumeItem(hero, itemName, consume, onDone)
	if hero == nil or hero:IsNull() then
		return
	end
	local item = CreateItem(itemName, hero, hero)
	if item == nil then
		onDone()
		return
	end
	hero:AddItem(item)
	-- 可叠加物品会并进背包里已有的同名堆，新建的那件随之失效，改用背包里的那堆
	local castItem = item
	if item:IsNull() then
		castItem = hero:FindItemInInventory(itemName)
		if castItem == nil then
			onDone()
			return
		end
	end
	Timers:CreateTimer(0.1, function()
		if hero:IsNull() or castItem:IsNull() then
			onDone()
			return
		end
		consume(castItem)
		onDone()
	end)
end

-- 馈赠直接给永久加成，不发物品：互斥判断与单件物品一致（真·银月可叠加，永远能吃）
function HasteMoonBundleOnSpell(keys)
	local ability = keys.ability
	local hero = keys.caster
	if hero == nil or hero:IsNull() or not hero:IsRealHero() or hero:HasModifier("modifier_arc_warden_tempest_double") then
		return
	end

	local needsWings = not hero:HasModifier("modifier_item_wings_of_haste_consumed")

	hero:EmitSound("Hero_Alchemist.Scepter.Cast")
	-- 先删馈赠腾出一格，物品栏满了也能逐件吃
	UTIL_Remove(ability)

	local function consumeMoon()
		ConsumeItem(hero, "item_moon_shard_datadriven", function(item)
			local modifier = "modifier_item_moon_shard_datadriven_consumed"
			local stacksBefore = hero:GetModifierStackCount(modifier, hero)
			AddStacks(item, hero, hero, modifier, 1, true)
			-- 层数没涨说明施加失败，保留物品让玩家手动吃
			if hero:GetModifierStackCount(modifier, hero) <= stacksBefore then
				return
			end
			EmitSoundOnClient("Item.MoonShard.Consume", hero)
			item:SpendCharge(1)
		end, function() end)
	end
	if needsWings then
		ConsumeItem(hero, "item_wings_of_haste", function(item)
			if not hero:HasModifier("modifier_item_wings_of_haste_consumed") then
				item:ApplyDataDrivenModifier(hero, hero, "modifier_item_wings_of_haste_consumed", {})
			end
			-- 没挂上说明施加失败，保留物品让玩家手动吃
			if not hero:HasModifier("modifier_item_wings_of_haste_consumed") then
				return
			end
			hero:EmitSound("Hero_Alchemist.Scepter.Cast")
			UTIL_RemoveImmediate(item)
		end, consumeMoon)
	else
		consumeMoon()
	end
end
