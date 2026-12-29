import { Game, character } from "./Utils";

beforeAll(async () => {
	await Game.loadAll();
});

afterEach(() => {
	document.getElementById("crafting-test-grid")?.remove();
});

/** A small body area grid like the crafting screen's, with one button per group */
function createGrid(names: string[]): HTMLElement {
	const grid = document.createElement("div");
	grid.id = "crafting-test-grid";
	for (const name of names) {
		const button = document.createElement("button");
		button.setAttribute("role", "radio");
		button.setAttribute("name", name);
		grid.append(button);
	}
	document.body.append(grid);
	return grid;
}

function marked(grid: HTMLElement): boolean[] {
	return [...grid.children].map(button => button.hasAttribute("data-equipped"));
}

describe("crafting body area markers", () => {
	it("marks exactly the given areas", () => {
		const grid = createGrid(["ItemArms", "ItemMouth", "ItemFeet"]);
		Game.DialogFocusGroup.MarkEquipped(grid.id, new Set(["ItemArms", "ItemFeet"]));
		expect(marked(grid)).toEqual([true, false, true]);

		Game.DialogFocusGroup.MarkEquipped(grid.id, new Set(["ItemMouth"]));
		expect(marked(grid)).toEqual([false, true, false]);

		Game.DialogFocusGroup.MarkEquipped(grid.id, new Set());
		expect(marked(grid)).toEqual([false, false, false]);
	});

	it("lists every area a craft fits, not only the first asset's", () => {
		const assets = (["ItemArms", "ItemLegs", "ItemFeet"] as const).map(group => character.assetGet(group, "HempRope"));
		expect(Game.CraftingEligibleGroups({ Assets: assets })).toEqual(new Set(["ItemArms", "ItemLegs", "ItemFeet"]));
	});

	it("has no areas without a craft", () => {
		expect(Game.CraftingEligibleGroups(null)).toEqual(new Set());
	});
});

describe("filtering the item list by body area", () => {
	it("shows an item for every area one of its assets fits, not only its first", () => {
		expect(Game.CraftingItemFitsGroup("HempRope", "ItemArms")).toBe(true);
		expect(Game.CraftingItemFitsGroup("HempRope", "ItemAddon")).toBe(true);
		expect(Game.CraftingItemFitsGroup("HempRope", "ItemMouth")).toBe(true);
	});

	it("uses an item's real area, not the group it borrows its files from", () => {
		const ears = character.assetGet("ItemEars", "CustomizableElfEars");
		expect(Game.CraftingItemFitsGroup("CustomizableElfEars", "ItemEars")).toBe(true);
		expect(Game.CraftingEligibleGroups({ Assets: [ears] })).toEqual(new Set(["ItemEars"]));
	});

	it("hides an item for areas it doesn't fit", () => {
		expect(Game.CraftingItemFitsGroup("HempRope", "ItemDevices")).toBe(false);
		expect(Game.CraftingItemFitsGroup("NotAnItem", "ItemArms")).toBe(false);
	});

	it("shows hemp rope for both the arms and the mouth", () => {
		expect(Game.CraftingItemFitsGroup("HempRope", "ItemArms")).toBe(true);
		expect(Game.CraftingItemFitsGroup("HempRope", "ItemMouth")).toBe(true);
	});
});

describe("the one area the preview wears a craft on", () => {
	/** Hemp rope fits many areas; these three are enough to pick from */
	function ropeAssets() {
		return (["ItemArms", "ItemLegs", "ItemFeet"] as const).map(group => character.assetGet(group, "HempRope"));
	}

	it("uses the picked area when the craft fits there", () => {
		const rope = ropeAssets();
		expect(Game.CraftingPreviewAsset({ Assets: rope }, "ItemLegs")).toBe(rope[1]);
	});

	it("falls back to the craft's first area otherwise", () => {
		const rope = ropeAssets();
		expect(Game.CraftingPreviewAsset({ Assets: rope }, null)).toBe(rope[0]);
		expect(Game.CraftingPreviewAsset({ Assets: rope }, "ItemMouth")).toBe(rope[0]);
	});

	it("wears a gag in one mouth slot, not all three", () => {
		const gags = (["ItemMouth", "ItemMouth2", "ItemMouth3"] as const).map(group => character.assetGet(group, "BallGag"));
		expect(Game.CraftingPreviewAsset({ Assets: gags }, "ItemMouth")).toBe(gags[0]);
	});

	it("doesn't redraw the preview when picking an area changes nothing on it", () => {
		const update = jest.spyOn(Game, "CraftingUpdatePreview").mockImplementation(() => {});
		const assetGrid = document.createElement("div");
		assetGrid.id = "crafting-asset-grid";
		assetGrid.scrollTo = () => {}; // jsdom has no scrolling
		document.body.append(assetGrid);
		const area = createGrid(["ItemArms"]).firstElementChild as HTMLButtonElement;
		area.setAttribute("aria-checked", "true");

		// No craft is being edited, so the preview wears nothing before and after
		Game.CraftingEventListeners._ClickGroup.call(area, new MouseEvent("click"));
		expect(update).not.toHaveBeenCalled();

		assetGrid.remove();
		update.mockRestore();
	});

	it("wears nothing without an item", () => {
		expect(Game.CraftingPreviewAsset({ Assets: [] }, "ItemArms")).toBeNull();
		expect(Game.CraftingPreviewAsset(null, null)).toBeNull();
	});
});

describe("clearing the crafted item", () => {
	it("removes the item and its settings but keeps the craft's name and description", () => {
		const update = jest.spyOn(Game, "CraftingUpdatePreview").mockImplementation(() => {});
		const craft = {
			Name: "My craft",
			Description: "Something nice",
			Assets: [character.assetGet("ItemArms", "LeatherCuffs")],
			ItemProperty: { OverridePriority: 5 },
			TypeRecord: { typed: 1 },
			Lock: character.assetGet("ItemMisc", "MetalPadlock"),
		};
		Game.CraftingClearAsset(craft);
		const { Name, Description, Assets, ItemProperty, TypeRecord, Lock } = craft;
		expect({ Name, Description, Assets, ItemProperty, TypeRecord, Lock }).toEqual({
			Name: "My craft", Description: "Something nice", Assets: [], ItemProperty: {}, TypeRecord: null, Lock: null,
		});
		expect(update).toHaveBeenCalled();
		update.mockRestore();
	});

	it("does nothing without a craft", () => {
		const update = jest.spyOn(Game, "CraftingUpdatePreview").mockImplementation(() => {});
		Game.CraftingClearAsset(null);
		expect(update).not.toHaveBeenCalled();
		update.mockRestore();
	});
});
