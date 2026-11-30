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

-- 让英雄用物品自己的施放逻辑吃掉一件吞噬类物品：
-- 原版吞噬 modifier 只认对应物品当 ability，自己挂复制品出不了属性。
-- 施放是异步的，物品要过一帧才吃完，所以清理放在定时器里，吃完后再做下一件
local function ConsumeItem(hero, itemName, onDone)
	local item = CreateItem(itemName, hero, hero)
	if item == nil then
		onDone()
		return
	end
	hero:AddItem(item)
	-- 可叠加物品会并进背包里已有的同名堆，新建的那件随之失效，改用背包里的那堆施放
	local castItem = item
	if item:IsNull() then
		castItem = hero:FindItemInInventory(itemName)
		if castItem == nil then
			onDone()
			return
		end
	end
	-- 同一帧生成又吃掉的物品还没同步到客户端，吃出的 buff 在状态栏找不到来源物品，不显示图标
	Timers:CreateTimer(0.1, function()
		if hero:IsNull() or castItem:IsNull() then
			onDone()
			return
		end
		-- 备用栏的物品不能施放，临时换进主栏，施放后原物品换回
		local slot = castItem:GetItemSlot()
		local swappedSlot = nil
		if slot > DOTA_ITEM_SLOT_6 then
			hero:SwapItems(slot, DOTA_ITEM_SLOT_6)
			swappedSlot = slot
		end
		hero:CastAbilityOnTarget(hero, castItem, hero:GetPlayerOwnerID())
		Timers:CreateTimer(0.1, function()
			if hero:IsNull() then
				return
			end
			if swappedSlot ~= nil then
				hero:SwapItems(DOTA_ITEM_SLOT_6, swappedSlot)
			end
			-- 没吃成功（物品还在身上）才清掉，避免留一件多余物品
			if not item:IsNull() and item:GetOwner() == hero then
				UTIL_Remove(item)
			end
			onDone()
		end)
	end)
end

-- 馈赠直接给永久加成，不发物品：急速之翼与真·银月之晶都创建物品并让英雄吃掉，
-- 互斥判断因此与单件物品完全一致（真·银月可叠加，永远能吃）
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
		ConsumeItem(hero, "item_moon_shard_datadriven", function() end)
	end
	if needsWings then
		ConsumeItem(hero, "item_wings_of_haste", consumeMoon)
	else
		consumeMoon()
	end
end
