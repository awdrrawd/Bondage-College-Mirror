"use strict";

// PistonMovement options in Hz: stopped low, stopped high, slow, medium, fast.
const ShackledOneBarPrisonFrequency = [0, 0, 0.2, 0.5, 0.8];

/** @type {ExtendedItemScriptHookCallbacks.ScriptDraw<ModularItemData>} */
function AssetsItemDevicesShackledOneBarPrisonScriptDrawHook(data, originalFunction, { C, Item }) {
	if (!ShackledOneBarPrisonFrequency[Item.Property?.TypeRecord?.d ?? 0]) return;

	AnimationRequestRefreshRate(C, Math.max(30, Player.GraphicsSettings.AnimationQuality * 0.6));
	AnimationRequestDraw(C);
}

/** @type {ExtendedItemScriptHookCallbacks.BeforeDraw<ModularItemData>} */
function AssetsItemDevicesShackledOneBarPrisonBeforeDrawHook(data, originalFunction, { C, L, Y, Property, AlphaMasks }) {
	if (L !== "Piston" && L !== "Phallus") return {};
	const mode = Property.TypeRecord?.d ?? 0;
	const frequency = ShackledOneBarPrisonFrequency[mode];
	if (mode !== 1 && !frequency) return {};

	// Keep the clipping edge and the stroke aligned with the body style.
	const style = InventoryGet(C, "BodyStyle")?.Asset;
	const offset = style?.DrawOffset?.find(entry => entry.Group === "Pussy")?.Y ?? 0;
	const highestY = Y - 85 + offset;
	AlphaMasks = [...AlphaMasks, [200, 423 + offset, 100, 115]];
	if (mode === 1) return { Y: highestY, AlphaMasks };

	// Both layers use the same frame time. Squaring the wave keeps the piston near the top longer.
	const phase = 2 * Math.PI * frequency * CurrentTime / MS_PER_SEC;
	const stroke = (1 + Math.cos(phase)) / 2;
	return { Y: highestY + Math.round(40 * stroke ** 2), AlphaMasks };
}
