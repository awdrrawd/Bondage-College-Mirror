import { Game, screen } from "./Utils";

beforeAll(async () => {
	await Game.loadAll();
	Game.CharacterCreatePlayer();
	Game.CharacterAppearanceSelection = Game.Player;
	await screen.set("Character", "Appearance");
});

beforeEach(async () => {
	Game.CharacterAppearanceSetDefault(Game.Player);
	await Game.AppearanceLoad();
	Game.AppearanceUseCharacterInPreviewsSetting = false;
});

afterEach(() => {
	Game.AppearancePreviewCleanup();
	jest.restoreAllMocks();
});

function showGroup(name: AssetGroupName): number {
	const index = Game.CharacterAppearanceGroups.findIndex((group: AssetGroup) => group.Name === name);
	expect(index).toBeGreaterThanOrEqual(0);
	const row = index % Game.CharacterAppearanceNumGroupPerPage;
	Game.CharacterAppearanceOffset = index - row;
	Game.AppearanceRun();
	return 175 + row * 95;
}

it.each(["HairFront", "HairBack", "Eyebrows", "Eyes", "Eyes2", "Mouth"] as const)("selects %s from static previews without offering removal", name => {
	screen.canvasClick(1410, showGroup(name));
	expect(Game.CharacterAppearanceMode).toBe("Cloth");
	expect(Game.CharacterAppearanceSelectedGroup.Name).toBe(name);
	Game.AppearanceRun();
	expect(Game.AppearanceMenu).not.toContain("Naked");
	expect(Game.AppearancePreviews).toHaveLength(0);

	const choice = Game.DialogInventory.findIndex((item: DialogInventoryItem) => !item.Worn);
	expect(choice).toBeGreaterThanOrEqual(0);
	const asset = Game.DialogInventory[choice].Asset;
	screen.canvasClick(1350 + (choice % 3) * 250, 225 + Math.floor(choice / 3) * 300);
	expect(Game.InventoryGet(Game.Player, name)?.Asset).toBe(asset);
});

it("keeps arrow cycling and honors the character preview setting", () => {
	Game.AppearanceUseCharacterInPreviewsSetting = true;
	const y = showGroup("HairFront");
	const original = Game.InventoryGet(Game.Player, "HairFront").Asset;
	screen.canvasClick(1580, y);
	expect(Game.InventoryGet(Game.Player, "HairFront").Asset).not.toBe(original);
	screen.canvasClick(1240, y);
	expect(Game.InventoryGet(Game.Player, "HairFront").Asset).toBe(original);
	screen.canvasClick(1410, y);
	expect(Game.AppearancePreviews.length).toBeGreaterThan(0);
});

it("cycles groups without previews when clicking the center", () => {
	const original = Game.InventoryGet(Game.Player, "Height").Asset;
	screen.canvasClick(1450, showGroup("Height"));
	expect(Game.CharacterAppearanceMode).toBe("");
	expect(Game.InventoryGet(Game.Player, "Height").Asset).not.toBe(original);
});

it("marks configurable items in the selection grid", () => {
	screen.canvasClick(1410, showGroup("Eyebrows"));
	const draw = jest.spyOn(Game, "DrawImageResize");
	Game.AppearanceRun();
	const icons = draw.mock.calls.filter(([path]) => path === "Icons/Use.png");
	expect(icons).toHaveLength(1);
});
