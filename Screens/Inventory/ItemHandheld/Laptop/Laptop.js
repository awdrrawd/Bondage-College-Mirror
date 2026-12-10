"use strict";

const LaptopStickerSlots = [
	{ name: "Center", key: "sm", x: 0, y: 0 },
	{ name: "UpperLeft", key: "stl", x: -1, y: -1 },
	{ name: "UpperRight", key: "str", x: 1, y: -1 },
	{ name: "LowerLeft", key: "sbl", x: -1, y: 1 },
	{ name: "LowerRight", key: "sbr", x: 1, y: 1 },
];

// Match Custom T-Shirt's Stamp indices, including t0 (None).
// Sample only the nontransparent bounds of the original stamp previews.
const LaptopShirtDecalBounds = [
	[4, 62, 208, 110],
	[15, 44, 193, 137],
	[20, 83, 181, 82],
	[6, 24, 207, 169],
	[24, 38, 171, 136],
	[8, 88, 201, 49],
	[21, 67, 195, 113],
	[0, 67, 220, 92],
	[46, 49, 129, 127],
	[9, 10, 187, 200],
	[25, 26, 168, 164],
	[31, 6, 167, 215],
	[14, 73, 195, 94],
	[15, 94, 191, 35],
	[11, 72, 201, 82],
	[31, 64, 156, 93],
	[10, 89, 205, 47],
	[2, 65, 216, 106],
	[19, 64, 183, 108],
	[48, 39, 125, 144],
	[19, 82, 191, 66],
	[33, 56, 156, 108],
	[0, 54, 220, 100],
	[0, 62, 221, 93],
	[26, 21, 166, 191],
];
const LaptopShirtDecalCount = LaptopShirtDecalBounds.length + 1;
const LaptopExtraDecals = [
	{ name: "Whiskers", scale: 1.48, preview: "Screens/Inventory/Mask/PetNose/w2.png" },
	{ name: "BallGag", scale: 1, preview: "Assets/Female3DCG/Necklace/Preview/NecklaceBallGag.png" },
];

// These Decals are absent from Custom T-Shirt's stamps. Crop the existing
// previews to their visible artwork when drawing them on the lid.
/** @type {{ name: string, bounds: [number, number, number, number], version?: string, preview?: string }[]} */
const LaptopClothingDecals = [
	{ name: "DenOfSin", bounds: [33, 31, 156, 159] },
	{ name: "CRABS", bounds: [0, 0, 90, 72] },
	{ name: "AmberFam", bounds: [53, 36, 115, 150] },
	{ name: "DemonsBar", bounds: [6, 56, 209, 110] },
	{ name: "FireBite", bounds: [0, 1, 71, 99] },
	{ name: "PirateRockRadio", bounds: [0, 6, 108, 57] },
	{ name: "Gangriels", bounds: [5, 77, 211, 69] },
	{ name: "LukeChill", bounds: [62, 24, 95, 157] },
	{ name: "Malkuth", bounds: [51, 39, 119, 143] },
	{ name: "MissMariasManor", bounds: [1, 47, 220, 130] },
	{ name: "RatAss", bounds: [40, 27, 132, 157] },
	{ name: "SlaveHelpline", bounds: [36, 36, 149, 149] },
	{ name: "VoidOrder", bounds: [13, 21, 281, 270] },
	{ name: "DataRoom", bounds: [24, 13, 203, 224] },
	{ name: "CyberTechCorp", bounds: [2, 4, 96, 96] },
	{ name: "MelodysBoutique", bounds: [0, 0, 90, 90] },
	// White on white in the picker otherwise, so its picker preview has an outline
	{ name: "SkullDecal", bounds: [0, 0, 90, 105], preview: "Assets/Female3DCG/ItemHandheld/LaptopStickers/Preview/SkullDecal.png" },
	{ name: "SpreaderBar", bounds: [0, 11, 95, 68] },
	{ name: "BellFlower", bounds: [0, 0, 101, 101] },
	{ name: "VelvetBunny", bounds: [1, 4, 122, 78] },
	{ name: "SADollhouse", bounds: [4, 2, 127, 86] },
	{ name: "MansionValentine", bounds: [0, 0, 100, 100] },
	{ name: "FaircloughManor", bounds: [16, 6, 67, 88] },
	{ name: "LMF", bounds: [1, 0, 110, 86] },
	{ name: "CTSimplified", bounds: [0, 6, 197, 184] },
	{ name: "BFPin", bounds: [0, 0, 267, 268] },
	{ name: "DisciplineCorner", bounds: [21, 21, 176, 176] },
	{ name: "TheOddRoom", bounds: [2, 66, 194, 62] },
	{ name: "ACF", bounds: [0, 0, 95, 93] },
	{ name: "PWO", bounds: [1, 0, 94, 90] },
	{ name: "MissMariasManor", version: "Version2", bounds: [1, 47, 220, 130] },
	{ name: "MissMariasManor", version: "Version3", bounds: [33, 91, 158, 41] },
];
const LaptopExtraDecalStart = LaptopShirtDecalCount + LaptopClothingDecals.length;
const LaptopDecalCount = LaptopExtraDecalStart + LaptopExtraDecals.length;

/** @param {number} decal */
function LaptopStickerPreviewPath(decal) {
	return LaptopExtraDecals[decal - LaptopExtraDecalStart]?.preview
		?? LaptopClothingDecals[decal - LaptopShirtDecalCount]?.preview
		?? LaptopStickerImagePath(decal);
}

/** @param {number} decal */
function LaptopStickerLabel(decal) {
	if (decal < LaptopShirtDecalCount) return AssetTextGet("ClothCustomTShirtOptiont" + decal);
	if (decal >= LaptopExtraDecalStart) {
		return AssetTextGet("ItemHandheldLaptopSticker" + LaptopExtraDecals[decal - LaptopExtraDecalStart].name);
	}
	const { name, version } = LaptopClothingDecals[decal - LaptopShirtDecalCount];
	const label = AssetGet("Female3DCG", "Decals", name)?.Description ?? name;
	return version ? label + " (" + AssetTextGet("Decals" + name + version) + ")" : label;
}

/**
 * Returns the image drawn on the lid for a sticker. Laptop-only stickers are found by name, so adding a clothing decal doesn't shift them.
 * @param {number} decal
 * @returns {string}
 */
function LaptopStickerImagePath(decal) {
	const clothingDecal = LaptopClothingDecals[decal - LaptopShirtDecalCount];
	if (clothingDecal?.version) return "Screens/Inventory/Decals/" + clothingDecal.name + "/" + clothingDecal.version + ".png";
	if (clothingDecal) return "Assets/Female3DCG/Decals/Preview/" + clothingDecal.name + ".png";
	if (decal < LaptopShirtDecalCount) return "Screens/Inventory/Cloth/CustomTShirt/t" + decal + ".png";
	return "Assets/Female3DCG/ItemHandheld/LaptopStickers/" + LaptopExtraDecals[decal - LaptopExtraDecalStart].name + ".png";
}

/**
 * Characters to redraw once a sticker image loads, by image URL. Sticker paths don't trigger the usual asset redraw.
 * @type {Map<string, Set<Character>>}
 */
const LaptopStickerLoads = new Map();

/** @type {ExtendedItemScriptHookCallbacks.PublishAction<ModularItemData, ModularItemOption>} */
function InventoryItemHandheldLaptopPublishActionHook(data, originalFunction, C, item, newOption, previousOption) {
	if (newOption.ModuleName !== "State" || newOption.Index === previousOption.Index) return;
	const chatData = { C, newOption, previousOption, newIndex: newOption.Index, previousIndex: previousOption.Index };
	const dictionary = ExtendedItemBuildChatMessageDictionary(chatData, data, item);
	ChatRoomPublishCustomAction(newOption.Index ? "ItemHandheldLaptopSetOpen" : "ItemHandheldLaptopSetClosed", false, dictionary.build());
}

/** @typedef {{ x: number, y: number }} LaptopPoint */

/**
 * Where the lid sits in each laptop sprite, and how tall the sticker canvas is for it.
 * The closed sprite shows the lid turned a quarter-turn counterclockwise.
 * Yoked uses the same art whether the laptop is open or closed.
 * @type {Record<"Open" | "Closed" | "Yoked", { canvasHeight: number, quarterTurn: boolean, topLeft: LaptopPoint, topRight: LaptopPoint, bottomLeft: LaptopPoint, bottomRight: LaptopPoint }>}
 */
const LaptopLids = {
	Open: {
		canvasHeight: 190,
		quarterTurn: false,
		topLeft: { x: 5, y: 14 },
		topRight: { x: 175, y: 14 },
		bottomLeft: { x: 5, y: 130 },
		bottomRight: { x: 175, y: 130 },
	},
	Closed: {
		canvasHeight: 190,
		quarterTurn: true,
		topLeft: { x: 43, y: 2 },
		topRight: { x: 151, y: 27 },
		bottomLeft: { x: 14, y: 154 },
		bottomRight: { x: 121, y: 182 },
	},
	Yoked: {
		canvasHeight: 150,
		quarterTurn: false,
		topLeft: { x: 0, y: 32 },
		topRight: { x: 163, y: 9 },
		bottomLeft: { x: 16, y: 146 },
		bottomRight: { x: 179, y: 122 },
	},
};

/** Size of the open lid in pixels. Sticker offsets are measured against it, so they follow the lid when it closes. */
const LaptopLidSize = { width: 170, height: 116 };

/** How far the corner slots sit from the lid center, as a share of the lid size. */
const LaptopStickerSlotSpacing = 0.26;

/** Largest box a sticker is fitted into before its own scale is applied. */
const LaptopStickerMaxSize = { width: 52, height: 42 };

/**
 * Returns the point a given share of the way from one point to another.
 * @param {LaptopPoint} from
 * @param {LaptopPoint} to
 * @param {number} amount - 0 returns `from`, 1 returns `to`
 * @returns {LaptopPoint}
 */
function LaptopLerpPoint(from, to, amount) {
	return { x: from.x + (to.x - from.x) * amount, y: from.y + (to.y - from.y) * amount };
}

/**
 * Finds a spot on the lid in the sprite, along with the lid's width and height directions there.
 * @param {typeof LaptopLids.Open} lid
 * @param {number} u - Position from the lid's left edge (0) to its right edge (1)
 * @param {number} v - Position from the lid's top edge (0) to its bottom edge (1)
 * @returns {{ center: LaptopPoint, across: LaptopPoint, down: LaptopPoint }}
 */
function LaptopLidSpot(lid, u, v) {
	const left = LaptopLerpPoint(lid.topLeft, lid.bottomLeft, v);
	const right = LaptopLerpPoint(lid.topRight, lid.bottomRight, v);
	const leftEdge = { x: lid.bottomLeft.x - lid.topLeft.x, y: lid.bottomLeft.y - lid.topLeft.y };
	const rightEdge = { x: lid.bottomRight.x - lid.topRight.x, y: lid.bottomRight.y - lid.topRight.y };
	return {
		center: LaptopLerpPoint(left, right, u),
		across: { x: right.x - left.x, y: right.y - left.y },
		down: LaptopLerpPoint(leftEdge, rightEdge, u),
	};
}

/**
 * Draws the chosen sticker of a `StickerN` layer onto the lid, skewed to match the lid's angle in the sprite.
 * @type {ExtendedItemScriptHookCallbacks.AfterDraw<ModularItemData>}
 */
function AssetsItemHandheldLaptopAfterDrawHook(data, originalFunction, { C, A, X, Y, L, Pose, Property, AlphaMasks, Transforms, drawCanvas, drawCanvasBlink }) {
	const slot = LaptopStickerSlots.find((_, i) => L === "Sticker" + (i + 1));
	if (!slot) return;
	const decal = Property.TypeRecord?.[slot.key] ?? 0;
	if (!Number.isInteger(decal) || decal < 1 || decal >= LaptopDecalCount) return;
	const url = LaptopStickerImagePath(decal);
	CommonDrawMarkDrawnAsset(C, url);
	const image = DrawGetImage(url);
	if (!image) {
		let characters = LaptopStickerLoads.get(url);
		if (characters) {
			// We're already waiting on that url load, so add this character to its refresh list
			characters.add(C);
			return;
		}

		characters = new Set([C]);
		LaptopStickerLoads.set(url, characters);
		CommonPromiseCatch(
			DrawImageCache.get(url).loaded()
				.then(() => characters?.forEach(char => char.MustDraw = true))
				.finally(() => LaptopStickerLoads.delete(url))
		);
		return;
	}

	let lid = Property.TypeRecord?.typed === 1 ? LaptopLids.Open : LaptopLids.Closed;
	if (Pose === "Yoked") lid = LaptopLids.Yoked;
	const canvas = AnimationGenerateTempCanvas(C, A, 180, lid.canvasHeight);
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";

	// Sticker position on the open lid, from 0 to 1 on each axis
	const lidX = 0.5 + slot.x * LaptopStickerSlotSpacing + (Property.LayerTranslationX?.[L] ?? 0) / LaptopLidSize.width;
	const lidY = 0.5 + slot.y * LaptopStickerSlotSpacing + (Property.LayerTranslationY?.[L] ?? 0) / LaptopLidSize.height;
	const { center, across, down } = lid.quarterTurn ? LaptopLidSpot(lid, lidY, 1 - lidX) : LaptopLidSpot(lid, lidX, lidY);
	const stickerRight = lid.quarterTurn ? { x: -down.x, y: -down.y } : across;
	const stickerDown = lid.quarterTurn ? across : down;
	ctx.transform(
		stickerRight.x / LaptopLidSize.width, stickerRight.y / LaptopLidSize.width,
		stickerDown.x / LaptopLidSize.height, stickerDown.y / LaptopLidSize.height,
		canvas.width / 2, canvas.height / 2,
	);

	// The part of the sticker image that holds its artwork
	const [sourceX, sourceY, sourceWidth, sourceHeight] = LaptopShirtDecalBounds[decal - 1]
		?? LaptopClothingDecals[decal - LaptopShirtDecalCount]?.bounds
		?? [0, 0, image.width, image.height];
	const extraScale = LaptopExtraDecals[decal - LaptopExtraDecalStart]?.scale ?? 1;
	const scale = Math.min(LaptopStickerMaxSize.width / sourceWidth, LaptopStickerMaxSize.height / sourceHeight) * extraScale;
	const width = sourceWidth * scale;
	const height = sourceHeight * scale;
	ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, -width / 2, -height / 2, width, height);

	const drawX = X + center.x - canvas.width / 2;
	const drawY = Y + center.y - canvas.height / 2;
	// The layer offset is already part of the lid position, so only the whole-item translation is passed on
	const transforms = { ...Transforms, TranslationX: Property.TranslationX ?? 0, TranslationY: Property.TranslationY ?? 0 };
	drawCanvas(canvas, drawX, drawY, AlphaMasks, undefined, transforms);
	drawCanvasBlink(canvas, drawX, drawY, AlphaMasks, undefined, transforms);
}
