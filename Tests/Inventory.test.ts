import { Game, character } from "./Utils";

import testData from "./Inventory.json";

let asset: ColorAssetMock;

beforeAll(async () => {
	await Game.loadAll();
	asset = {
		Name: "Foo",
		get ColorableLayerCount() { return this.DefaultColor.length; },
		DefaultColor: ["Default", "#112233"],
		Difficulty: 0,
		Group: {
			ColorSchema: ["Default", "White", "Asian", "Black"],
		},
	};
});

describe("AppearanceItem.fromAsset", () => {
	it("item from asset", () => {
		expect(Game.AppearanceItem.fromAsset(asset, {
			color: "Black",
			difficulty: 5,
			property: { Difficulty: 3 },
		})).toEqual({
			Asset: asset,
			Color: ["Black", "Black"],
			Difficulty: 5,
			Property: { Difficulty: 3 },
		});
	});

	it("item with invalid color", () => {
		expect(Game.AppearanceItem.fromAsset(asset, { color: "Blegh" })).toMatchObject({
			Color: ["Default", "#112233"],
			Difficulty: 0,
			Property: {},
		});
	});

	it("item with too short of a color array", () => {
		expect(Game.AppearanceItem.fromAsset(asset, { color: ["#445566"] })).toMatchObject({
			Color: ["#445566", "#112233"],
			Difficulty: 0,
			Property: {},
		});
	});

	it("item with too long of a color array", () => {
		expect(Game.AppearanceItem.fromAsset(asset, { color: ["#444444", "#555555", "#666666"] })).toMatchObject({
			Color: ["#444444", "#555555"],
			Difficulty: 0,
			Property: {},
		});
	});
});

describe("AppearanceItem.fromName", () => {
	it("item from group- and asset name", () => {
		expect(Game.AppearanceItem.fromName("ItemArms", "NylonRope", { color: "#778899" })).toMatchObject({
			Color: ["#778899"],
			Difficulty: 0,
			Property: {},
		});
	});

	it("item from invalid group- and/or asset name", () => {
		expect(Game.AppearanceItem.fromName("Foo", "Bar")).toBe(null);
	});
});

describe("InventoryWearItems", () => {
	let C: Character;

	beforeEach(() => {
		C ??= character.create("InventoryWear");
		character.appearanceReset(C);
	});

	it("single item", () => {
		const item: Item = Game.AppearanceItem.fromName("BodyUpper", "Small", { color: "Black" });
		const equipped: Item[] = Game.InventoryWearItems(C, item);

		expect(equipped?.length).toBe(1);
		expect(equipped[0]).toBe(item);
		expect(character.inventoryGet(C, "BodyUpper")).toBe(item);
	});

	it("multiple items", () => {
		const items: Item[] = [
			Game.AppearanceItem.fromName("BodyUpper", "Small", { color: "Black" }),
			Game.AppearanceItem.fromName("BodyLower", "Small", { color: "Black" }),
		];
		const equipped = Game.InventoryWearItems(C, items);

		expect(equipped?.length).toBe(2);
		expect(equipped[0]).toBe(items[0]);
		expect(equipped[1]).toBe(items[1]);
		expect(character.inventoryGet(C, "BodyUpper")).toBe(items[0]);
		expect(character.inventoryGet(C, "BodyLower")).toBe(items[1]);
	});

	it("failure", () => {
		const refItem = character.inventoryGet(C, "BodyUpper");
		// @ts-expect-error: Deliberate invalid asset data
		const item: Item = { Asset: null };
		const equipped: Item[] = Game.InventoryWearItems(C, item);

		expect(equipped?.length).toBe(0);
		expect(refItem).not.toBe(null);
		expect(character.inventoryGet(C, "BodyUpper")).toBe(refItem);
		expect(character.inventoryGet(C, "BodyUpper")).not.toBe(item);
	});
});

describe("InventoryReplaceAppearance", () => {
	let C: Character;

	beforeEach(() => {
		C ??= character.create("InventoryReplaceAppearance");
		character.appearanceReset(C);
	});

	const appearance = testData.InventoryReplaceAppearance as ItemBundle[];

	it("full replacement", () => {
		const items = character.appearanceUnpack(appearance);
		Game.InventoryReplaceAppearance(C, items);
		const diff = character.appearancePack(C.Appearance.filter(item => !items.includes(item)));
		expect(diff).toEqual([]);
	});

	const param = [{ neverFallback: true }, { neverFallback: false }];
	it.each(param)("partial replacement (neverFallback: $neverFallback)", ({ neverFallback }) => {
		const hairFront = C.Appearance.find(item => item.Asset.Group.Name === "HairFront")!;
		let remainingItems: ItemBundle[];
		if (neverFallback) {
			remainingItems = character.appearancePack([hairFront]);
			hairFront.Color.fill("#FFFFFF");
		} else {
			hairFront.Color.fill("#FFFFFF");
			remainingItems = character.appearancePack([hairFront]);
		}

		const itemsCandidate = character.appearanceUnpack(appearance);
		const items = itemsCandidate.filter(item => item.Asset.Group.Name !== "HairFront");

		Game.InventoryReplaceAppearance(C, items, { neverFallback });
		const diff = character.appearancePack(C.Appearance.filter(item => !items.includes(item)));
		expect(diff).toEqual(remainingItems);
	});
});
