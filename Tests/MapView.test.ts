import { Game } from "./Utils";

// Mock out all the stuff that's required before ChatRoom.js can load
Game.ChatRoomCharacterViewRun = () => {};
Game.ChatRoomCharacterViewDraw = () => {};
Game.ChatRoomCharacterViewDrawUi = () => {};
Game.ChatRoomCharacterViewClick = () => {};
Game.ChatRoomCharacterViewKeyDown = () => {};
Game.ChatRoomCharacterViewCanLeave = () => {};
Game.ChatRoomCharacterViewScreenshot = () => {};
Game.ChatRoomCharacterViewActivate = () => {};
Game.ChatRoomCharacterViewRightClick = () => {};

Game.ChatRoomMapViewRun = () => {};
Game.ChatRoomMapViewDraw = () => {};
Game.ChatRoomMapViewDrawUi = () => {};
Game.ChatRoomMapViewClick = () => {};
Game.ChatRoomMapViewKeyDown = () => {};
Game.ChatRoomMapViewKeyUp = () => {};
Game.ChatRoomMapViewMouseDown = () => {};
Game.ChatRoomMapViewMouseUp = () => {};
Game.ChatRoomMapViewMouseMove = () => {};
Game.ChatRoomMapViewMouseWheel = () => {};
Game.ChatRoomMapViewRoomUpdated = () => {};
Game.ChatRoomMapViewCanStartWhisper = () => {};
Game.ChatRoomMapViewCanLeave = () => {};
Game.ChatRoomMapViewScreenshot = () => {};
Game.ChatRoomMapViewActivate = () => {};
Game.ChatRoomMapViewDeactivate = () => {};
Game.ChatRoomMapViewResize = () => {};
Game.ChatRoomMapViewRightClick = () => {};

Game.load("../Scripts/lib/LZString.js");

Game.load("../Scripts/Common.js");
Game.load("../Scripts/BitString.js");
Game.load("../Screens/Online/ChatRoom/ChatRoom.js");
Game.load("../Screens/Online/ChatRoom/ChatRoomMapView.js");
Game.load("../Screens/Online/ChatRoom/MapColorPicker.js");
Game.load("../Screens/Online/ChatRoom/MapDecals.js");

Game.load("../Assets/MapData.js");
Game.load("../Scripts/Map.js");
Game.load("../Scripts/Element.js");
Game.MapDataLoad();

Game.Player = {};
Game.Player.MapData = null;

beforeEach(() => {
	Game.ChatRoomData = {};
	Game.ChatRoomData.MapData = Game.ChatRoomMapViewInitialize("Always");
	Game.MapManager.Map.loadGlobalMapData(Game.ChatRoomData.MapData);
});

afterEach(() => {
	Game.MapManager.Map.clear();
	document.body.replaceChildren();
});

function resetEditor() {
	Game.ChatRoomMapViewActiveTool = "";
	Game.ChatRoomMapViewEditStarted = false;
	Game.ChatRoomMapViewEditMode = "";
	Game.ChatRoomMapViewEditSubMode = "";
	Game.ChatRoomMapViewEditObject = null;
	Game.ChatRoomMapViewEditRange = 1;
}

function paintAt(x: number, y: number, altKey = false) {
	const tileSize = 1000 / ((Game.ChatRoomMapViewPerceptionRange * 2) + 1);
	const offsetX = (Game.ChatRoomMapViewSplitPosition - tileSize) / 2;
	const offsetY = (1000 - tileSize) / 2;
	Game.MouseX = offsetX + (x + 0.5) * tileSize;
	Game.MouseY = offsetY + (y + 0.5) * tileSize;
	Game.ChatRoomMapViewMouseMove({ altKey });
}

function beginPaint() {
	Game.CurrentScreen = "ChatRoom";
	Game.ChatRoomActiveView = Game.ChatRoomViews.Map;
	Game.ChatRoomMapViewEditStarted = true;
	Game.ChatRoomMapViewEditRange = 1;
	Game.ChatRoomMapViewActiveTool = "Brush";
}

describe("editor palette", () => {
	it("clears the selected doodad when the edit mode changes", () => {
		Game.ChatRoomMapViewEditMode = "Object";
		Game.ChatRoomMapViewEditSubMode = "EmptySpace";
		const emptySpace = Game.MapDataGetObject(100);
		Game.ChatRoomMapViewEditObject = emptySpace;

		Game.ChatRoomMapViewEditorSetMode("Object", "EmptySpace");
		expect(Game.ChatRoomMapViewEditObject).toBe(emptySpace);
		expect(Game.ChatRoomMapViewEditSubMode).toBe("EmptySpace");

		Game.ChatRoomMapViewEditorSetMode("ObjectType", "");
		expect(Game.ChatRoomMapViewEditMode).toBe("ObjectType");
		expect(Game.ChatRoomMapViewEditSubMode).toBe("");
		expect(Game.ChatRoomMapViewEditObject).toBeNull();

		Game.ChatRoomMapViewEditorSetMode("Object", "Bedroom");
		expect(Game.ChatRoomMapViewEditMode).toBe("Object");
		expect(Game.ChatRoomMapViewEditSubMode).toBe("Bedroom");
		expect(Game.ChatRoomMapViewEditObject).toBeNull();

		Game.ChatRoomMapViewEditorSetMode("Object", "LivingRoom");
		expect(Game.ChatRoomMapViewEditSubMode).toBe("LivingRoom");
		expect(Game.ChatRoomMapViewEditObject).toBeNull();

		Game.ChatRoomMapViewEditMode = "Tile";
		Game.ChatRoomMapViewEditSubMode = "Floor";
		Game.ChatRoomMapViewEditObject = Game.MapDataGetTile(100);
		Game.ChatRoomMapViewEditorSetMode("TileType", "");
		expect(Game.ChatRoomMapViewEditSubMode).toBe("");
		expect(Game.ChatRoomMapViewEditObject).toBeNull();

		resetEditor();
	});
});

describe("brush", () => {
	it("paints only while a doodad is selected in tile, object, or effect mode", () => {
		const map = Game.MapManager.Map;
		beginPaint();

		Game.ChatRoomMapViewEditMode = "Object";
		Game.ChatRoomMapViewEditSubMode = "Bedroom";
		Game.ChatRoomMapViewEditObject = null;
		map.setObject(1, 1, Game.MapDataGetObject(2010), 0);
		paintAt(1, 1);
		expect(map.getObjectId(1, 1)).toBe(2010);

		const emptySpace = Game.MapDataGetObject(100);
		Game.ChatRoomMapViewEditObject = emptySpace;
		paintAt(1, 1);
		expect(map.getObjectId(1, 1)).toBe(100);

		map.setTile(2, 2, Game.MapDataGetTile(101), 0);
		Game.ChatRoomMapViewEditMode = "TileType";
		Game.ChatRoomMapViewEditObject = Game.MapDataGetTile(100);
		paintAt(2, 2);
		expect(map.getTileId(2, 2)).toBe(101);
		expect(Game.ChatRoomMapViewEditMode).toBe("TileType");

		map.setObject(3, 3, Game.MapDataGetObject(2010), 0);
		Game.ChatRoomMapViewEditMode = "ObjectType";
		Game.ChatRoomMapViewEditObject = emptySpace;
		paintAt(3, 3);
		expect(map.getObjectId(3, 3)).toBe(2010);
		expect(Game.ChatRoomMapViewEditMode).toBe("ObjectType");

		resetEditor();
	});

	it("selects the brush when a doodad is chosen", () => {
		const tile = Game.MapDataGetTile(101);
		Game.ChatRoomMapViewEditorSetSelection(tile, "Tile", false);
		expect(Game.ChatRoomMapViewActiveTool).toBe("Brush");
		expect(Game.ChatRoomMapViewEditMode).toBe("Tile");
		expect(Game.ChatRoomMapViewEditObject.ID).toBe(tile.ID);

		resetEditor();
	});
});

describe("eraser", () => {
	it("erases to the default doodad for the current palette", () => {
		const map = Game.MapManager.Map;
		beginPaint();
		Game.ChatRoomMapViewActiveTool = "Eraser";

		map.setTile(1, 1, Game.MapDataGetTile(101), 0);
		Game.ChatRoomMapViewEditMode = "Tile";
		paintAt(1, 1, true);
		expect(map.getTileId(1, 1)).toBe(100);

		map.setObject(2, 2, Game.MapDataGetObject(2010), 0);
		Game.ChatRoomMapViewEditMode = "Object";
		paintAt(2, 2, false);
		expect(map.getObjectId(2, 2)).toBe(100);
		paintAt(2, 2, true);
		expect(map.getObjectId(2, 2)).toBe(101);

		map.addEffect(3, 3, Game.MapDataGetEffect(11), 0);
		Game.ChatRoomMapViewEditMode = "Effect";
		paintAt(3, 3, true);
		expect(map.getEffects(3, 3)).toEqual([]);

		map.setTile(1, 2, Game.MapDataGetTile(101), 0);
		Game.ChatRoomMapViewEditMode = "TileType";
		paintAt(1, 2, false);
		expect(map.getTileId(1, 2)).toBe(100);
		expect(Game.ChatRoomMapViewEditMode).toBe("TileType");

		map.setObject(4, 0, Game.MapDataGetObject(2010), 0);
		Game.ChatRoomMapViewEditMode = "ObjectType";
		paintAt(4, 0, true);
		expect(map.getObjectId(4, 0)).toBe(101);
		expect(Game.ChatRoomMapViewEditMode).toBe("ObjectType");

		resetEditor();
	});

	it("selects the brush for a doodad and clears a tool that can no longer paint", () => {
		const tile = Game.MapDataGetTile(101);
		Game.ChatRoomMapViewActiveTool = "Eraser";
		Game.ChatRoomMapViewEditorSetSelection(tile, "Tile", false);
		expect(Game.ChatRoomMapViewActiveTool).toBe("Brush");

		Game.ChatRoomMapViewEditorSetMode("TileType", "");
		expect(Game.ChatRoomMapViewActiveTool).toBe("");
		expect(Game.ChatRoomMapViewEditObject).toBeNull();

		Game.ChatRoomMapViewActiveTool = "Eraser";
		Game.ChatRoomMapViewEditMode = "Object";
		Game.ChatRoomMapViewEditSubMode = "Bedroom";
		Game.ChatRoomMapViewEditObject = Game.MapDataGetObject(100);
		Game.ChatRoomMapViewEditorSetMode("ObjectType", "");
		expect(Game.ChatRoomMapViewActiveTool).toBe("Eraser");
		expect(Game.ChatRoomMapViewEditObject).toBeNull();

		Game.ChatRoomMapViewEditorSetMode("", "");
		expect(Game.ChatRoomMapViewActiveTool).toBe("");

		resetEditor();
	});

	it("does not paint without an active tool", () => {
		const map = Game.MapManager.Map;
		beginPaint();
		Game.ChatRoomMapViewActiveTool = "";
		Game.ChatRoomMapViewEditMode = "Tile";
		Game.ChatRoomMapViewEditObject = Game.MapDataGetTile(100);
		map.setTile(1, 1, Game.MapDataGetTile(101), 0);
		paintAt(1, 1);
		expect(map.getTileId(1, 1)).toBe(101);

		resetEditor();
	});
});

describe("recent items", () => {
	it("keeps a single copy of a doodad", () => {
		Game.ServerSend = () => {};
		Game.Player.RecentlyUsedMapElements = [];
		const effect = Game.MapDataGetEffect(11);
		Game.ChatRoomMapViewEditorSetSelection(effect, "Effect", true);
		Game.ChatRoomMapViewEditorSetSelection(effect, "Effect", true);
		expect(Game.Player.RecentlyUsedMapElements).toEqual([effect]);

		const copy = { ...effect, Color: [...effect.Color] };
		Game.ChatRoomMapViewEditorSetSelection(copy, "Effect", true);
		expect(Game.Player.RecentlyUsedMapElements).toEqual([copy]);

		resetEditor();
	});
});

describe("editor selection", () => {
	it("marks the selected doodad after the palette is rebuilt", () => {
		Game.ElementButton = {
			Create: (_id: unknown, _onClick: unknown, _options: unknown, html: { button: { attributes: Record<string, unknown> } }) => {
				const button = document.createElement("button");
				for (const [key, value] of Object.entries(html.button.attributes) as [string, string][]) {
					if (value != null) button.setAttribute(key, value);
				}
				return button;
			},
		};
		const shadow = Game.MapDataGetEffect(11);
		const tint = Game.MapDataGetEffect(14);
		Game.ChatRoomMapViewEditObject = { ...shadow };
		const selected = Game.ChatRoomMapViewCreateMapElementItem(shadow, false, true);
		const other = Game.ChatRoomMapViewCreateMapElementItem(tint, false, true);
		expect(selected.getAttribute("aria-checked")).toBe("true");
		expect(other.getAttribute("aria-checked")).toBe("false");

		resetEditor();
	});
});

describe("Nordic braided border", () => {
	it.each([
		["", "BorderHorizontal", 0], ["E", "BorderHorizontal", 0], ["W", "BorderHorizontal", 0], ["EW", "BorderHorizontal", 0],
		["N", "BorderHorizontal", 90], ["S", "BorderHorizontal", 90], ["NS", "BorderHorizontal", 90],
		["ES", "Corner", 0], ["SW", "Corner", 90], ["NW", "Corner", 180], ["NE", "Corner", 270],
		["ESW", "Tee", 0], ["NSW", "Tee", 90], ["NEW", "Tee", 180], ["NES", "Tee", 270],
		["NESW", "Cross", 0],
	] as const)("connects to '%s' and updates when erased", (directions, style, rotation) => {
		const map = Game.MapManager.Map;
		const border = Game.MapDataGetTile(183);
		map.setTile(2, 2, border);
		map.setTile(1, 1, border);
		const offsets = { N: [2, 1], E: [3, 2], S: [2, 3], W: [1, 2] };
		for (const [direction, [x, y]] of Object.entries(offsets)) {
			if (directions.includes(direction)) map.setTile(x, y, border);
		}
		const image = Game.ChatRoomMapViewResolveTile(border, 2, 2, false);
		expect(image.Style).toBe("NordicBraided" + style);
		expect(image.Rotation ?? 0).toBe(rotation);
		for (const [x, y] of Object.values(offsets)) map.setTile(x, y, Game.MapDataGetTile(180));
		expect(Game.ChatRoomMapViewResolveTile(border, 2, 2, false).Style).toBe("NordicBraidedBorderHorizontal");
	});

	it("does not wrap across rows", () => {
		const border = Game.MapDataGetTile(183);
		Game.MapManager.Map.setTile(Game.ChatRoomMapViewWidth - 1, 0, border);
		Game.MapManager.Map.setTile(0, 2, border);
		expect(Game.ChatRoomMapViewResolveTile(border, 0, 1, false)).toMatchObject({ Style: border.Style, Rotation: 90 });
	});
});

it("draws the connected border through the grid renderer with a single placeable ID", () => {
	const map = Game.MapManager.Map;
	const border = Game.MapDataGetTile(183);
	for (const [x, y] of [[1, 2], [2, 2], [3, 2], [2, 3]]) map.setTile(x, y, border);
	const draw = jest.fn();
	const mocks = {
		ChatRoomMapViewCollision: () => {},
		ChatRoomMapViewDrawTethers: () => {},
		ChatRoomPlayerIsAdmin: () => false,
		ChatRoomCharacter: [],
		ChatRoomMapViewPerceptionRange: 5,
		MouseIn: () => false,
		DrawGetImage: (url: string) => url,
		DrawImageResize: draw,
		DrawRect: () => {},
		MainCanvas: {},
		CommonGetFont: () => "12px sans-serif",
	};
	const saved = Object.fromEntries(Object.keys(mocks).map(key => [key, Reflect.get(Game, key)]));
	try {
		Object.assign(Game, mocks);
		Game.ChatRoomMapViewDrawGrid(0, 0, 1100, 1100);
		expect(draw).toHaveBeenCalledWith("Assets/Map/Tiles/Floor/NordicBraidedTee.png", 700, 700, 100, 100, { Rotation: 0 });
		expect(draw).toHaveBeenCalledWith("Assets/Map/Tiles/Floor/NordicBraidedBorderHorizontal.png", 700, 800, 100, 100, { Rotation: 90 });
		map.setTile(2, 1, border);
		Game.ChatRoomMapViewDrawGrid(0, 0, 1100, 1100);
		expect(draw).toHaveBeenCalledWith("Assets/Map/Tiles/Floor/NordicBraidedCross.png", 700, 700, 100, 100, { Rotation: undefined });
	} finally {
		Object.assign(Game, saved);
	}
});
