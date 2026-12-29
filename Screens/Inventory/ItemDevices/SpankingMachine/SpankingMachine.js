"use strict";

/**
 * @typedef {AnimationPersistentData & {
 *   phase?: number,
 *   lastTime?: number,
 *   frame?: { layers: Character["AppearanceLayers"], left: Item, right: Item }
 * }} SpankingMachineData
 */

// Indexed by the Speed module options.
const SpankingMachinePeriod = [2 * MS_PER_SEC, 4 * MS_PER_SEC, MS_PER_SEC];

// Fraction of a cycle and degrees from vertical. The short forward stroke ends in a rebound.
const SpankingMachineSwing = [[0, 6], [0.26, -8], [0.34, -8], [0.46, 41], [0.53, 32], [0.62, 36], [0.93, 6], [1, 6]];

/**
 * @param {number} phase - Progress through one cycle, from 0 to 1
 * @param {number} trim - Size adjustment in degrees at full extension
 * @returns {number} The angle towards the wearer in degrees
 */
function SpankingMachineAngle(phase, trim) {
	for (let i = 1; i < SpankingMachineSwing.length; i++) {
		const [end, to] = SpankingMachineSwing[i];
		if (phase > end) continue;
		const [start, from] = SpankingMachineSwing[i - 1];
		const t = (phase - start) / (end - start);
		const progress = i === 3 ? t * t : (1 - Math.cos(Math.PI * t)) / 2;
		const swing = from + (to - from) * progress;
		return swing + trim * Math.max(0, swing) / 41;
	}
	return 0;
}

/** @type {ExtendedItemScriptHookCallbacks.ScriptDraw<ModularItemData, SpankingMachineData>} */
function AssetsItemDevicesSpankingMachineScriptDrawHook(data, originalFunction, { C, Item, PersistentData }) {
	const state = PersistentData();
	const settings = Item.Property?.TypeRecord;
	if (settings?.p === 1) {
		state.lastTime = undefined;
		return;
	}

	const period = SpankingMachinePeriod[settings?.s ?? 0];
	const elapsed = CurrentTime - (state.lastTime ?? CurrentTime);
	state.phase = CommonModulo((state.phase ?? 0) + elapsed / period, 1);
	state.lastTime = CurrentTime;
	AnimationRequestRefreshRate(C, Math.max(30, Player.GraphicsSettings.AnimationQuality * 0.6));
	AnimationRequestDraw(C);
}

/** @type {ExtendedItemScriptHookCallbacks.BeforeDraw<ModularItemData, SpankingMachineData>} */
function AssetsItemDevicesSpankingMachineBeforeDrawHook(data, originalFunction, { C, CA, L, Property, PersistentData }) {
	const left = L === "LeftArm" || L === "LeftPaddle";
	if (!left && L !== "RightArm" && L !== "RightPaddle") return {};
	const state = PersistentData();
	// CharacterLoadCanvas builds a new layer list for each redraw, including paused slider previews.
	if (!state.frame || state.frame.layers !== C.AppearanceLayers) {
		// At the 160 px lever length, compensate for the difference in hip half-width from Normal.
		const size = InventoryGet(C, "BodyLower")?.Asset.Name;
		const trim = size === "Small" ? 1.5 : size === "Large" ? -2.5 : size === "XLarge" ? -4 : 0;
		const phase = state.phase ?? 0;
		const timing = Property.TypeRecord?.t ?? 0;
		const swing = SpankingMachineAngle(phase, trim);
		const opposite = timing === 0 ? SpankingMachineAngle(CommonModulo(phase + 0.5, 1), trim) : swing;

		// Share each draw-only rotation between the arm and paddle without modifying the worn item.
		state.frame = {
			layers: C.AppearanceLayers,
			left: timing === 3 ? CA : { ...CA, Property: { ...Property, Rotation: swing } },
			right: timing === 2 ? CA : { ...CA, Property: { ...Property, Rotation: -opposite } },
		};
	}

	return { CA: left ? state.frame.left : state.frame.right };
}

const SpankingMachineSlider = "SpankingMachinePosition";

/** @type {ExtendedItemScriptHookCallbacks.Load<ModularItemData>} */
function InventoryItemDevicesSpankingMachineLoadHook(data, originalFunction) {
	originalFunction();
	const slider = ElementCreateRangeInput(SpankingMachineSlider, 0, 0, 1, 0.001);
	slider.setAttribute("aria-label", AssetTextGet("ItemDevicesSpankingMachinePosition"));
	slider.oninput = () => {
		const C = CharacterGetCurrent();
		if (!C || !DialogFocusItem || ExtendedItemPermissionMode) return;
		// Pause through the normal permission and chat path. Scrubbing itself stays local.
		if (DialogFocusItem.Property.TypeRecord?.p !== 1) {
			ModularItemSetType(data.modules[0], 1, data);
			if (DialogFocusItem?.Property.TypeRecord?.p !== 1) return;
		}
		const state = /** @type {SpankingMachineData} */ (AnimationPersistentDataGet(C, data.asset));
		state.phase = slider.valueAsNumber;
		C.MustDraw = true;
	};
}

/** @type {ExtendedItemScriptHookCallbacks.Draw<ModularItemData>} */
function InventoryItemDevicesSpankingMachineDrawHook(data, originalFunction) {
	originalFunction();
	const C = CharacterGetCurrent();
	const slider = ElementWrap(SpankingMachineSlider);
	if (!slider) return;
	slider.hidden = ExtendedItemPermissionMode || (data.currentModule !== ModularItemBase && data.currentModule !== "Playback");
	if (!C || slider.hidden) return;
	const state = /** @type {SpankingMachineData} */ (AnimationPersistentDataGet(C, data.asset));
	ElementSetValue(slider, Math.round((state.phase ?? 0) * 1000) / 1000);
	DrawTextFit(AssetTextGet("ItemDevicesSpankingMachinePosition"), 1500, 720, 700, "White", "Black");
	ElementPosition(slider, 1500, 785, 700);
}

/** @type {ExtendedItemScriptHookCallbacks.Exit<ModularItemData>} */
function InventoryItemDevicesSpankingMachineExitHook(data, originalFunction) {
	ElementRemove(SpankingMachineSlider);
	originalFunction?.();
}
