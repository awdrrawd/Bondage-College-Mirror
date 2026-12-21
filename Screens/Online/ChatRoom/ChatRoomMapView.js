"use strict";

const ChatRoomMapViewName = "Map";
var ChatRoomMapViewPerceptionRange = 4;
var ChatRoomMapViewPerceptionRangeMin = 1;
var ChatRoomMapViewPerceptionRangeMax = 7;
/** @type {ChatRoomMapViewEditModeType} */
var ChatRoomMapViewEditMode = "";
var ChatRoomMapViewEditPath = "";
var ChatRoomMapViewLastSearch = "";
/** @type {"" | ChatRoomMapTileType | ChatRoomMapObjectType} */
var ChatRoomMapViewEditSubMode = "";
/** Currently dragging the mouse with an active tool */
var ChatRoomMapViewEditStarted = false;
/** @type {ChatRoomMapViewToolName | ""} */
var ChatRoomMapViewActiveTool = "";
/** @type {null | ChatRoomMapDoodad} */
var ChatRoomMapViewEditObject = null;
/**
 * @type {number[]}
 * @deprecated Use {@link ChatRoomMapViewPixelToTileCoordinates} and {@link ChatRoomMapViewEditRange}
 */
var ChatRoomMapViewEditSelection = [];
var ChatRoomMapViewEditRange = 1;
/**
 * Leashes the player asked others' clients to tie or untie, by member number, until their map data shows it done
 * @type {Map<number, { tie: boolean, time: number }>}
 */
var ChatRoomMapViewTetherRequests = new Map();
var ChatRoomMapViewMaxEditRange = 5;
/**
 * @type {ServerChatRoomMapData[]}
 * @deprecated Handled internally by {@link MapManager}.
 */
var ChatRoomMapViewEditBackup = [];
/** @type {null | number} */
var ChatRoomMapViewUpdatePlayerNext = null;
/** @type {null | number} */
var ChatRoomMapViewUpdateLastMapDataNext = null;
/**
 * @type {never}
 * @deprecated Use {@link ChatRoomMapViewHoveredCharacter.C}
 */
var ChatRoomMapViewFocusedCharacter = /** @type {never} */ (null);
/**
 * @type {never}
 * @deprecated Use {@link ChatRoomMapViewHoveredCharacter.X}
 */
var ChatRoomMapViewFocusedCharacterX = /** @type {never} */ (0);
/**
 * @type {never}
 * @deprecated Use {@link ChatRoomMapViewHoveredCharacter.Y}
 */
var ChatRoomMapViewFocusedCharacterY = /** @type {never} */ (0);
/**
 * The character a click should act on: the sprite under the cursor, or a shared-tile name tag.
 * `nameTag` means the label is already drawn, so the sprite nickname and status icons stay hidden.
 * @type {null | { C: OnlineCharacter, X: number, Y: number, Zoom: number, nameTag?: boolean }}
 */
var ChatRoomMapViewHoveredCharacter = null;
var ChatRoomMapViewSuperPowersActive = false;
// The base number of miliseconds required to reach a new tile
var ChatRoomMapViewBaseMovementSpeed = 200;
/** @type {null | ChatRoomMapMovement} */
var ChatRoomMapViewMovement = null;
/** @type {ChatRoomMapType[]} */
var ChatRoomMapViewTypeList = ["Never", "Hybrid", "Always"];
var ChatRoomMapViewUpdatePlayerTime = 500;
const ChatRoomMapViewWhisperRange = 1;
const ChatRoomMapViewInteractionRange = 1;
/** How far a leashed character can go from where her leash is held, in tiles */
const ChatRoomMapViewLeashRange = 2;
const ChatRoomMapViewRemoteRange = ChatRoomMapViewPerceptionRangeMax;
const ChatRoomMapSignTextMaxLength = 150;
var ChatRoomMapViewEditorMaxRecentElements = 16;
var ChatRoomMapViewSplitPosition = 1000;
var ChatRoomMapViewSplitPositionMax = 1500;
var ChatRoomMapViewSplitPositionMin = 500;
/** The narrowest the map color picker gets while still fitting its header buttons */
var ChatRoomMapViewColorPickerMinWidth = 600;
/** @type {null | number} - The split position before the color picker widened the chat, restored when it closes */
var ChatRoomMapViewColorPickerSplitRestore = null;

/**
 * @type {boolean[]}
 * @deprecated Use {@link MapManager.Map.isTileVisible()}
 */
var ChatRoomMapViewVisibilityMask = [];
/**
 * @type {boolean[]}
 * @deprecated Use {@link MapManager.Map.isTileHearable()}
 */
var ChatRoomMapViewAudibilityMask = [];
/** @type {Uint16Array | null} */
var ChatRoomMapViewTileFog = null;
/** @type {Uint16Array | null} */
var ChatRoomMapViewObjectFog = null;
var ChatRoomMapViewKeysPressed = {
	North: false,
	South: false,
	West: false,
	East: false,
};
var ChatRoomMapViewStartOfKeyPress = 0;
/** @type {Map<number, OnlineCharacter[]>} */
var ChatRoomMapViewCharacterMap = new Map();
/** @type {{ C: OnlineCharacter, rect: RectTuple, charX: number, charY: number, zoom: number }[]} */
var ChatRoomMapViewNameTags = [];
/** TRUE while an admin picks where the selected teleport pad sends to */
var ChatRoomMapViewTeleportPadPicking = false;
/** @type {null | number} - The teleport pad whose menu is open */
var ChatRoomMapViewTeleportPadIndex = null;
/** @type {null | { indexes: number[], color: HexColor }} - The teleport pads shown in the color being picked for them */
var ChatRoomMapViewTeleportPadPreview = null;
/** TRUE while the color picker is open over the chat log */
var ChatRoomMapViewColorPicker = false;
/** @type {Map<string, HTMLCanvasElement>} - Map object images already colorized, by image and color */
var ChatRoomMapViewColoredImages = new Map();
/** @type {null | HTMLElement} */
var ChatRoomMapViewDialogMenu = null;
/** @type {HTMLElement} */
var ChatRoomMapViewPanel;
/** @type {HTMLElement} */
var ChatRoomMapViewPanelContainer;

document.addEventListener("blur", () => {
	if (ChatRoomMapViewIsActive()) ChatRoomMapViewBlur();
});

/**
 * Returns TRUE if the player is an admin and activated her super powers on the map
 * @returns {boolean} - TRUE if super powers are active
 */
function ChatRoomMapViewHasSuperPowers() { return ChatRoomMapViewSuperPowersActive && ChatRoomPlayerIsAdmin(); }

/**
 * When the screen loses focus, we clear the keys pressed because we don't want movement to get stuck
 */
function ChatRoomMapViewBlur() {
	ChatRoomMapViewKeysPressed = {South: false, West: false, East: false, North: false};
}

/**
 * Initializes the map to its default blank state
 * @param {ChatRoomMapType} mode
 * @returns {ServerChatRoomMapData}
 */
function ChatRoomMapViewInitialize(mode) {
	const defaultMap = String.fromCharCode(ChatRoomMapViewObjectStartID).repeat(ChatRoomMapViewWidth * ChatRoomMapViewHeight);
	return {
		Type: mode,
		Tiles: defaultMap,
		Objects: defaultMap,
		Effects: undefined,
	};
}

/**
 * The shape of the map color picker, following the chat column. The width is clamped so the header buttons
 * always fit and the tint square (as tall as it is wide) never outgrows the panel.
 * @returns {RectTuple}
 */
function ChatRoomMapViewColorPickerShape() {
	const width = CommonClamp(MainCanvasWidth - ChatRoomMapViewSplitPosition, ChatRoomMapViewColorPickerMinWidth, 910);
	return [MainCanvasWidth - width, 15, width, 970];
}

/** Applies the current shapes of the map color picker and of the backdrop hiding the chat behind it, if the picker is open */
function ChatRoomMapViewColorPickerSyncShape() {
	if (!ChatRoomMapViewColorPicker) return;
	const root = ElementWrap(ColorPicker.ids.root);
	if (!root) return;
	ColorPicker._shapes.set(root, ChatRoomMapViewColorPickerShape());
	ColorPickerResize(false);
	const backdrop = ElementWrap("chat-room-map-view-color-picker-backdrop");
	if (backdrop) ElementPositionFixed(backdrop, ChatRoomMapViewSplitPosition, 0, MainCanvasWidth - ChatRoomMapViewSplitPosition, 1000);
}

/**
 * Sets the width of the chat room map
 * @param {number} width
 */
function ChatRoomMapViewSetSplitPosition(width) {
	const chatDiv = ElementWrap("chat-room-div");
	// The chat can't get narrower than the open color picker, so the picker never covers the map
	if (ChatRoomMapViewColorPicker) width = Math.min(width, MainCanvasWidth - ChatRoomMapViewColorPickerMinWidth);
	if (chatDiv && width >= 2000) {
		ChatRoomMapViewSplitPosition = 2000;
		ElementSetSize("chat-room-content", 2000);
		chatDiv.setAttribute("hidden", "true");
		return;
	}
	if (chatDiv) {
		chatDiv.removeAttribute("hidden");
		document.getElementById("InputChat")?.dispatchEvent(new InputEvent("input"));
	}
	ChatRoomMapViewSplitPosition = CommonClamp(width, ChatRoomMapViewSplitPositionMin, ChatRoomMapViewSplitPositionMax);
	ElementSetSize("chat-room-content", ChatRoomMapViewSplitPosition);
	ChatRoomMapViewColorPickerSyncShape();
}

/**
 * Initializes the character's map data to its default blank state
 * @param {Character} C - The character to be initialized
 * @returns {ChatRoomMapData | null}
 */
function ChatRoomMapViewInitializeCharacter(C) {
	if (ChatRoomData?.MapData?.Type !== "Always" && ChatRoomData?.MapData?.Type !== "Hybrid") return null;
	// We use LastMapData here in case it's a relog into the room
	const isEntering = C.MapData == null;
	const oldData = C.MapData ??
		(C.IsPlayer() && Player.ImmersionSettings.ReturnToChatRoom && Player.LastChatRoom?.Name === ChatRoomData?.Name ?
			Player.LastMapData
			: undefined
		);
	C.LastMapData = C.MapData = ServerAccountDataSyncedValidate.MapData(oldData, C);
	if (C.IsPlayer()) {
		// Nobody enters a room with her leash already tied to a tether point
		if (isEntering) delete C.MapData.Tether;
		// We throw in an update so that everyone sees us at the proper location
		ServerSend("ChatRoomCharacterMapDataUpdate", C.MapData);
	}
	return C.MapData;
}

/**
 * Validate the passed chat room map positions.
 * @param {unknown} position
 * @returns {ChatRoomMapPos}
 */
function ChatRoomMapViewValidatePosition(position) {
	const pos = /** @type {ChatRoomMapPos} */ (position);
	return ServerAccountDataSyncedValidate.MapData.Pos(pos, Player);
}

/**
 * Checks if the coordinates are out of bounds relative to the map
 * @param {ChatRoomMapPos} position
 */
function ChatRoomMapViewIsOutOfBounds(position) {
	return position.X > ChatRoomMapViewWidth || 0 > position.X || position.Y > ChatRoomMapViewHeight || 0 > position.Y;
}

/**
 * Performs cleanup when leaving the chat room map
 * @deprecated
 * @returns {void} - Nothing
 */
function ChatRoomMapViewLeave() {
	ChatRoomMapViewDeactivate();
	ChatRoomActivateView(ChatRoomCharacterViewName);
	Player.MapData = undefined;
}

/**
 * Activates the chat room map
 * @returns {void} - Nothing
 */
function ChatRoomMapViewActivate() {
	MapManager.OnViewActivate();
	ChatRoomMapViewCreateEditorUI();
	ChatRoomMapViewCreateMapMovementButtons();
}



/** @type {ScreenResizeHandler} */
function ChatRoomMapViewResize() {
	if (ElementWrap("chat-room-map-view-panel-editor")) ElementPositionFixed("chat-room-map-view-panel-editor", 0, 0, 300, 800);
	if (ElementWrap("chat-room-map-view-panel")) ElementPositionFixed("chat-room-map-view-panel", 0, 0, ChatRoomMapViewSplitPosition, 1000);
	ChatRoomMapViewColorPickerSyncShape();
	ElementSetSize("chat-room-content", ChatRoomMapViewSplitPosition);
}


function ChatRoomMapViewCreateEditorUI() {
	const content = ElementWrap("chat-room-content");

	if (!ElementWrap("chat-room-map-view-panel")) ChatRoomMapViewPanel = ElementCreate({
		tag: "div",
		attributes: { id: "chat-room-map-view-panel" },
		parent: content,
	});

	if (!ElementWrap("chat-room-map-view-panel-container"))	ChatRoomMapViewPanelContainer = ElementCreate({
		tag: "div",
		attributes: { id: "chat-room-map-view-panel-container" },
		parent: ChatRoomMapViewPanel,
	});

	ChatRoomMapViewShowEditor();
	ChatRoomMapViewCreateDialogMenu();
}

function ChatRoomMapViewCreateMapMovementButtons() {
	const content = ElementWrap("chat-room-content");
	const superPowersBtn = ElementWrap("chat-room-map-superpowers-btn") ?? ElementButton.Create("chat-room-map-superpowers-btn", () => {
		if (!ChatRoomPlayerIsAdmin()) return;
		ChatRoomMapViewSuperPowersActive = !ChatRoomMapViewSuperPowersActive;
		ElementButton.SetImage(superPowersBtn, "Icons/" + (ChatRoomMapViewSuperPowersActive ? "SuperPowersActive" : "SuperPowersInactive") + ".png");
		MapManager.Map.updatePlayerPerception();
	}, {
		image: "Icons/" + (ChatRoomMapViewSuperPowersActive ? "SuperPowersActive" : "SuperPowersInactive") + ".png",
		tooltip: "Toggle Super Powers",
	}, {
		button: {
			classList: ["chat-room-map-control-btn"],
		}
	});

	superPowersBtn.toggleAttribute("concealed", !ChatRoomPlayerIsAdmin());
	if (!ElementWrap("chat-room-map-controls")) ElementCreate({
		tag: "div",
		attributes: { id: "chat-room-map-controls" },
		parent: content,
		children: [
			{
				tag: "div",
				attributes: { id: "chat-room-map-move-container" },
				children: [
					{
						tag: "div",
						attributes: { id: "chat-room-map-move-row" },
						children: [
							ElementButton.Create("chat-room-map-move-north", () => {
								if (ChatRoomMapViewMovement?.Direction === "North") {
									ChatRoomMapViewSetMapViewMovement(null);
									return;
								}
								ChatRoomMapViewMove("North");
							}, {
								image: "Icons/North.png",
								tooltip: "Move North",
							}, {
								button: { classList: ["chat-room-map-control-btn"] }
							}),

							superPowersBtn,
						]
					},{
						tag: "div",
						attributes: { id: "chat-room-map-move-row" },
						children: [
							.../** @type {ChatRoomMapDirection[]} */(["West", "South", "East"]).map((direction) => {
								return ElementButton.Create(`chat-room-map-move-${direction.toLocaleLowerCase()}`, () => {
									if (ChatRoomMapViewMovement?.Direction === direction) {
										ChatRoomMapViewSetMapViewMovement(null);
										return;
									}
									ChatRoomMapViewMove(direction);
								}, {
									image: `Icons/${direction}.png`,
									tooltip: `Move ${direction}`,
								}, {
									button: { classList: ["chat-room-map-control-btn"] }
								});
							}),
						]
					}
				]
			}
		],
	});

	ChatRoomMapViewUpdateMovementButtons();
}

function ChatRoomMapViewUpdateMovementButtons() {
	const duration = ChatRoomMapViewMovement
		? ChatRoomMapViewMovement.TimeEnd - ChatRoomMapViewMovement.TimeStart
		: 0;

	["north", "west", "south", "east"].forEach(dir => {
		const btn = ElementWrap("chat-room-map-move-" + dir);
		if (!btn) return;

		const capitalizedDir = dir.charAt(0).toUpperCase() + dir.slice(1);
		const active = ChatRoomMapViewMovement?.Direction === capitalizedDir;

		btn.classList.toggle("active", active && !!ChatRoomMapViewMovement);
		btn.style.setProperty("--button-animation-duration", duration + "ms");
		ElementButton.SetImage(btn, "Icons/" + (active ? "Cancel" : capitalizedDir) + ".png");
	});
}

function ChatRoomMapViewCreateDialogMenu() {
	if (ElementWrap("chat-room-map-view-dialog-menu")) return;
	ChatRoomMapViewDialogMenu = ElementCreate({
		tag: "div",
		classList: ["chat-room-map-view-dialog"],
		attributes: { id: "chat-room-map-view-dialog-menu", hidden: "true" },
		children: [
			{
				tag: "header",
				classList: ["chat-room-map-view-dialog-header"],
				children: [
					{
						tag: "div",
						classList: ["chat-room-map-view-dialog-header-title"],
						textContent: "Title"
					},
					ElementButton.Create(null, () => {
						ChatRoomMapViewCloseDialogMenu();
					},
					{
						tooltip: "Close",
					},
					{
						button: {
							classList: ["chat-room-map-view-dialog-header-close-button"],
							children: [
								"×"
							]
						}
					}),
				]
			},
			{
				tag: "div",
				classList: ["chat-room-map-view-dialog-content"],
				children: [
				]
			},
			{
				tag: "footer",
				classList: ["chat-room-map-view-dialog-footer"],
				children: [
				]
			},
		],
		parent: ChatRoomMapViewPanelContainer,
	});
}

/**
 * @param {string} title
 * @param {HTMLElement} [content]
 * @param {HTMLElement} [footer]
 */
function ChatRoomMapViewShowDialogMenu(title, content, footer) {
	ChatRoomMapViewEndColorEditing();
	if (ElementWrap("chat-room-map-view-dialog-menu")) ChatRoomMapViewCreateDialogMenu();
	ChatRoomMapViewDialogMenu?.removeAttribute("hidden");
	const titleElement = ChatRoomMapViewDialogMenu?.querySelector(".chat-room-map-view-dialog-header-title");
	if (titleElement) titleElement.textContent = title;
	ChatRoomMapViewDialogMenu?.querySelector(".chat-room-map-view-dialog-content")?.replaceChildren(content ?? "");
	ChatRoomMapViewDialogMenu?.querySelector(".chat-room-map-view-dialog-footer")?.replaceChildren(footer ?? "");
}

function ChatRoomMapViewHideDialogMenu() {
	ChatRoomMapViewEndColorEditing();
	ChatRoomMapViewDialogMenu?.setAttribute("hidden", "true");
	ChatRoomMapViewTeleportPadIndex = null;
	ChatRoomMapViewTeleportPadPicking = false;
}

/**
 * Closes the dialog from its close button
 * @returns {void}
 */
function ChatRoomMapViewCloseDialogMenu() {
	ChatRoomMapViewSetSelectedTile(undefined);
	ChatRoomMapViewResetColorTool();
}

/**
 * Gets the display name of a map object
 * @param {ChatRoomMapObject} object
 * @returns {string}
 */
function ChatRoomMapViewGetObjectDisplayName(object) {
	return object.Name ?? CommonUncamelize(object.Style).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
}

function ChatRoomMapViewShowEditor() {
	if (ElementWrap("chat-room-map-view-panel-editor")) return;

	ElementCreate({
		tag: "div",
		attributes: {
			id: "chat-room-map-view-panel-editor",
			"data-is-admin": ChatRoomPlayerIsAdmin() ? "true" : undefined
		},
		children: [
			// search
			{
				tag: "div",
				attributes: { id: "chat-room-map-view-panel-editor-search" },
				children: [
					{
						tag: "img",
						attributes: {
							id: "chat-room-map-view-panel-editor-search-icon",
							src: "Icons/Search.svg",
							"aria-hidden": "true",
						},
					},
					{
						tag: "input",
						attributes: {
							id: "chat-room-map-view-panel-editor-search-input",
							type: "search",
							autofocus: true,
							autocomplete: "off",
						},
						eventListeners: {
							keyup: function (e) {
								if (!ChatRoomMapViewKeyUp(e)) {
									ChatRoomMapViewReloadEditorPanel(false, this.value);
								}
							},
						}
					}
				]
			},
			{
				tag: "div",
				attributes: { id: "chat-room-map-view-panel-editor-content" },
				children: [
					{
						tag: "div",
						attributes: { id: "chat-room-map-view-panel-editor-buttons-list", role: "group" },
						children: [],
					},
					{
						tag: "div",
						attributes: { id: "chat-room-map-view-panel-editor-items"},
						children: [
							ElementCreateRadioButtonGroup("chat-room-map-view-panel-editor-items-grid",
								() => {},
								"",
								[]
							),
							{
								"tag": "div",
								"attributes": { id: "chat-room-map-view-panel-editor-recent-items" },
								children: [
									{
										"tag": "div",
										"attributes": { id: "chat-room-map-view-panel-editor-recent-items-label"},
										children: [TextGet("ChatRoomMapViewRecentItemsLabel")]
									},
									ElementCreateRadioButtonGroup("chat-room-map-view-panel-editor-recent-items-grid",
										() => {},
										"",
										[]
									)
								]
							},
							{
								"tag": "div",
								"attributes": { id: "chat-room-map-view-panel-editor-selection"  },
								children: []
							}
						]

					},
				],
			},
		],
		parent: ChatRoomMapViewPanelContainer,
	});
	ChatRoomMapViewReloadEditorPanel();
	ChatRoomMapViewResize(true);
}

/**
 * Switches the editor palette mode.
 *
 * Changing mode or submode clears the selected doodad.
 * A tool that can no longer paint is cleared too.
 * @param {ChatRoomMapViewEditModeType} mode
 * @param {"" | ChatRoomMapTileType | ChatRoomMapObjectType} subMode
 */
function ChatRoomMapViewEditorSetMode(mode, subMode) {
	if (ChatRoomMapViewEditMode === mode && ChatRoomMapViewEditSubMode === subMode) return;
	ChatRoomMapViewEditMode = mode;
	ChatRoomMapViewEditSubMode = subMode;
	ChatRoomMapViewEditObject = null;
	const activeTool = ChatRoomMapViewGetActiveTool();
	if (activeTool && !activeTool.canPaint()) ChatRoomMapViewSetActiveTool("");
}

/**
 * @param {ChatRoomMapDoodad} item
 * @param {MapDataDoodadType} type
 * @param {boolean} [updateRecent]
 * @deprecated Use {@link ChatRoomMapViewEditorSetSelection} instead
 * @returns {void}
 */
function ChatRoomMapViewSetSelection(item, type, updateRecent=true) {
	ChatRoomMapViewEditorSetSelection(item, type, updateRecent);
}

/**
 * @param {ChatRoomMapDoodad} item
 * @param {MapDataDoodadType} type
 * @param {boolean} [updateRecent]
 * @returns {void}
 */
function ChatRoomMapViewEditorSetSelection(item, type, updateRecent=true) {
	/** @type {"" | ChatRoomMapTileType | ChatRoomMapObjectType} */
	let subMode = "";
	if (MapDoodadIsObject(item) || MapDoodadIsTile(item)) {
		subMode = item.Type;
	}
	ChatRoomMapViewEditorSetMode(type, subMode);
	ChatRoomMapViewEditObject = CommonCloneDeep(item);
	ChatRoomMapViewSetActiveTool("Brush");
	if (MapDoodadIsObject(item)) {
		if ((item.AssetName != null) && (item.AssetGroup != null) && !InventoryAvailable(Player, item.AssetName, item.AssetGroup)) return;
	}
	ElementWrap("chat-room-map-view-panel-editor-recent-items-grid")?.setAttribute("value", item.ID, );
	if (updateRecent) {
		Player.RecentlyUsedMapElements = [
			item,
			...Player.RecentlyUsedMapElements.filter((existingItem) => existingItem.DoodadType !== item.DoodadType || existingItem.ID !== item.ID),
		].slice(0, ChatRoomMapViewEditorMaxRecentElements);
		ServerSend('AccountUpdate', {
			RecentlyUsedMapElements: MapPackDoodads(Player.RecentlyUsedMapElements),
		});
		ChatRoomMapViewReloadEditorPanel(true);
		return;
	}
	ElementWrap("chat-room-map-view-panel-editor-selection")?.replaceChildren?.(...ChatRoomMapViewGetSelection());
}

/**
 * Refreshes the UI
 * @param {boolean} [selectionOnly]
 * @param {string} [search]
 */
function ChatRoomMapViewReloadEditorPanel(selectionOnly=false, search="") {
	if (search != null) ChatRoomMapViewLastSearch = search;

	ElementWrap("chat-room-map-view-panel-editor-recent-items-grid")?.replaceChildren?.(...ChatRoomMapViewGetRecentItems());
	ElementWrap("chat-room-map-view-panel-editor-selection")?.replaceChildren?.(...ChatRoomMapViewGetSelection());
	if (selectionOnly) return;

	ElementWrap("chat-room-map-view-panel-editor-items-grid")?.replaceChildren?.(...ChatRoomMapViewGetItems(search));
	ElementWrap("chat-room-map-view-panel-editor-buttons-list")?.replaceChildren?.(...ChatRoomMapViewGetButtons());

	const panel = ElementWrap("chat-room-map-view-panel-editor");
	if (panel == null) return;

	if (ChatRoomMapViewEditMode !== "") {
		panel.setAttribute("data-edit-mode", ChatRoomMapViewEditMode);
	} else {
		panel.removeAttribute("data-edit-mode");
	}

	if (ChatRoomMapViewEditSubMode !== "") {
		panel.setAttribute("data-edit-mode-sub", ChatRoomMapViewEditSubMode);
	} else {
		panel.removeAttribute("data-edit-mode-sub");
	}
}

function ChatRoomMapViewGetButtons() {
	const zoomButtons = [
		ChatMapRoomViewCreateCategoryButton(() => {
			ChatRoomMapViewPerceptionRange = CommonClamp(ChatRoomMapViewPerceptionRange - 1, ChatRoomMapViewPerceptionRangeMin, ChatRoomMapViewPerceptionRangeMax);
		},"Icons/Plus.png", TextGet("EditorButtonTextZoomIn")),

		ChatMapRoomViewCreateCategoryButton(() => {
			ChatRoomMapViewPerceptionRange = CommonClamp(ChatRoomMapViewPerceptionRange + 1,ChatRoomMapViewPerceptionRangeMin, ChatRoomMapViewPerceptionRangeMax);
		}, "Icons/Minus.png", TextGet("EditorButtonTextZoomOut")),
	];

	if (!ChatRoomPlayerIsAdmin()) return zoomButtons;
	const backButton = ChatMapRoomViewCreateCategoryButton(() => {
		switch (ChatRoomMapViewEditMode) {
			case "Object":
				ChatRoomMapViewEditorSetMode("ObjectType", "");
				break;
			case "Tile":
				ChatRoomMapViewEditorSetMode("TileType", "");
				break;
			case "ObjectSettings":
				ChatRoomMapViewHideDialogMenu();
				ChatRoomMapViewResetColorTool();
				ChatRoomMapViewEditMode = "";
				break;
			case "ObjectType":
			case "TileType":
			case "Effect":
				ChatRoomMapViewEditorSetMode("", "");
				break;
			case "":
				break;
		}
		ChatRoomMapViewReloadEditorPanel();
	}, "Icons/MapView.png", TextGet("EditorButtonTextBack"));

	const editRangeButton = ElementButton.Create(null, function () {
		ChatRoomMapViewEditRange = CommonParseInt(this.getAttribute("aria-valuenow") ?? "") ?? 1;
		this.querySelector(".button-image")?.setAttribute("src",  `Icons/Range/${ChatRoomMapViewEditRange.toString()}.png`);
	}, { image: `Icons/Range/${ChatRoomMapViewEditRange.toString()}.png`,
		tooltip:  TextGet("EditorButtonTextEditRange"),
		tooltipPosition: "right",
	 }, {
		button: { classList: ["chat-room-map-view-category-button"],
			attributes:{
				role: "spinbutton",
				"aria-valuenow": ChatRoomMapViewEditRange,
				"aria-valuemin": 1,
				"aria-valuemax": ChatRoomMapViewMaxEditRange,
			}
		 }
	});

	const buttons = [
		...zoomButtons,
		ElementButton.Create(null, function () {
			if (!ChatRoomPlayerIsAdmin()) return;
			MapManager.Map.hasFogEnabled = !MapManager.Map.hasFogEnabled;
			this.querySelector(".button-image")?.setAttribute("src", `Icons/Fog${ChatRoomMapFogIsActive() ? "Active" : "Inactive"}.png`);
		}, { image: `Icons/Fog${ChatRoomMapFogIsActive() ? "Active" : "Inactive"}.png`,
			tooltip: TextGet("EditorButtonTextToggleFog"),
			tooltipPosition: "right",
		}, {
			button: { classList: ["chat-room-map-view-category-button"],
				attributes:{
					role: "checkbox",
				}
			}
		}),
		ChatMapRoomViewCreateCategoryButton(() => {
			if (!ChatRoomPlayerIsAdmin()) return;
			ChatRoomMapViewUndo();
		}, "Icons/Undo.png", TextGet("EditorButtonTextUndo")),


	];

	const objectEditing = ChatRoomMapViewEditMode === "Object" || ChatRoomMapViewEditMode === "ObjectType";
	const eraserButton = ElementWrap("chat-room-map-view-eraser") ?? ElementButton.Create("chat-room-map-view-eraser", function () {
		if (this.getAttribute("aria-checked") === "true") {
			ChatRoomMapViewSetActiveTool("Eraser");
		} else if (ChatRoomMapViewTools.Brush.canPaint()) {
			ChatRoomMapViewSetActiveTool("Brush");
		} else {
			ChatRoomMapViewSetActiveTool("");
		}
	}, {
		image: "Icons/Eraser.svg",
		tooltip: objectEditing ? TextGet("EditorButtonTextEraserAlt") : TextGet("EditorButtonTextEraser"),
		tooltipPosition: "right",
	}, {
		button: {
			classList: ["chat-room-map-view-category-button"],
			attributes: {
				role: "checkbox",
				"aria-checked": ChatRoomMapViewActiveTool === "Eraser" ? "true" : "false",
			},
		},
	});
	const eraserButtons = ChatRoomMapViewTools.Eraser.canPaint() ? [eraserButton] : [];

	switch (ChatRoomMapViewEditMode) {
		case "":
			return [
				ChatMapRoomViewCreateCategoryButton(() => {
					if (!ChatRoomPlayerIsAdmin()) return;
					ChatRoomMapViewEditMode = "TileType";
					ChatRoomMapViewEditSubMode = "";
					ChatRoomMapViewReloadEditorPanel();
				}, "Icons/EditTile.png", TextGet("EditorButtonTextEditTiles")),

				ChatMapRoomViewCreateCategoryButton(() => {
					if (!ChatRoomPlayerIsAdmin()) return;
					ChatRoomMapViewEditMode = "ObjectType";
					ChatRoomMapViewEditSubMode = "";
					ChatRoomMapViewReloadEditorPanel();
				}, "Icons/EditObject.png", TextGet("EditorButtonTextEditObjects")),

				ChatMapRoomViewCreateCategoryButton(() => {
					if (!ChatRoomPlayerIsAdmin()) return;
					ChatRoomMapViewEditorSetSelection(MapDataGetEffect(AssetsMapDataEffects[1].ID), "Effect", false);
					ChatRoomMapViewReloadEditorPanel();
				}, "Icons/Light.png", TextGet("EditorButtonTextEditEffects")),

				ChatMapRoomViewCreateCategoryButton(() => {
					if (!ChatRoomPlayerIsAdmin()) return;
					ChatRoomMapViewEditMode = "ObjectSettings";
					ChatRoomMapViewEditSubMode = "";
					ChatRoomMapViewEditObject = null;
					ChatRoomMapViewReloadEditorPanel();
				}, "Icons/Use.png", TextGet("EditorButtonTextObjectSettings")),
				...buttons,
			];
		case "ObjectSettings":
			return [
				backButton,
				...buttons,
			];
		case "ObjectType":
			return [
				backButton,
				editRangeButton,
				...eraserButtons,
				...[...MapDataObjectTypes].map((type) => {
					return ChatMapRoomViewCreateCategoryButton(() => {
						ChatRoomMapViewEditorSetMode("Object", type);
						ChatRoomMapViewReloadEditorPanel();

					}, MapGetAssetUrl("Object") + "Type/" + type + ".png", TextGet("ObjectTypeName" + type));
				}),
				...buttons,
			];
		case "TileType":
			return [
				backButton,
				editRangeButton,
				...eraserButtons,
				...[...MapDataTileTypes].map((type) => {
					return ChatMapRoomViewCreateCategoryButton(() => {
						ChatRoomMapViewEditorSetMode("Tile", type);
						ChatRoomMapViewReloadEditorPanel();

					}, MapGetAssetUrl("Tile") + "Type/" + type + ".png", TextGet("TileTypeName" + type));
				}),
				...buttons,
			];
		default: {
			return [
				backButton,
				editRangeButton,
				...eraserButtons,
				...buttons,
			];
		}
	}
}

/**
 * Creates a category button
 * @param {(this: HTMLButtonElement, ev: PointerEvent) => void} callback
 * @param {string} image
 * @param {string} [tooltip]
 */
function ChatMapRoomViewCreateCategoryButton(callback, image, tooltip) {
	return ElementButton.Create(null, callback, { image,
		tooltip: tooltip,
		tooltipPosition: "right",
	 }, {
		button: { classList: ["chat-room-map-view-category-button"] }
	});
}

/**
 * Returns the list of items for the current mode
 * @param {string} [search]
 * @returns {Element[]}
 */
function ChatRoomMapViewGetItems(search) {
	if (search) { // can't search / didn't bother for effects because they have no name like "red" or "yellow tint"
		let items = [...MapDataTiles.values(), ...MapDataObjects.values(), ...MapDataEffects.values()];
		if (ChatRoomMapViewEditSubMode != "") {
			items = items.filter((item) => item.Type == ChatRoomMapViewEditSubMode);
		}

		const searchTokens = search.toLowerCase().trim().split(/\s+/);
		items = items.filter((item) => {
			if (MapDoodadIsDeprecated(item)) return false;
			if (!MapDoodadIsPhysicalElement(item) || !item.Style) return false;

			const styleWords = CommonUncamelize(item.Style);
			return searchTokens.every((sToken) =>
				styleWords.some((sWord) => sWord.includes(sToken))
			);
		});
		return [...items].map((item) => ChatRoomMapViewCreateMapElementItem(item));
	}
	switch (ChatRoomMapViewEditMode) {
		case "Tile":
		case "TileType": {
			const items = [...MapDataTiles.values()].filter((tile) => tile.Type == ChatRoomMapViewEditSubMode);
			return [...items].map((item) => ChatRoomMapViewCreateMapElementItem(item));
		}
		case "Object": {
			const items = [...MapDataObjects.values()].filter((object) => object.Type == ChatRoomMapViewEditSubMode && object.DeprecatedID === undefined);
			return [...items].map((item) => ChatRoomMapViewCreateMapElementItem(item));
		}
		case "Effect":
			return [...MapDataEffects.values()].map((item) => ChatRoomMapViewCreateMapElementItem(item));
		default:
			return [];
	}
}

/**
 * Typecheck for {@link ChatRoomMapEffect}
 * @param {ChatRoomMapDoodad} element - The element to check
 * @returns {element is ChatRoomMapEffect}
 * @deprecated Use {@link MapDoodadIsEffect}
 */
function ChatRoomMapViewIsChatRoomMapEffect(element) {
	return element.DoodadType === "Effect";
}

/**
 * Typecheck for {@link ChatRoomMapPhysicalElement}
 * @param {ChatRoomMapDoodad} element - The element to check
 * @returns {element is ChatRoomMapPhysicalElement}
 * @deprecated Use {@link MapDoodadIsPhysicalElement}
 */
function ChatRoomMapViewIsChatRoomMapPhysicalElement(element) {
	return "Style" in element;
}

/**
 * Typecheck for {@link ChatRoomMapObject}
 * @param {ChatRoomMapDoodad} element - The element to check
 * @returns {element is ChatRoomMapObject}
 * @deprecated Use {@link MapDoodadIsObject}
 */
function ChatRoomMapViewIsChatRoomMapObject(element) {
	return element.DoodadType === "Object";
}

/**
 * Typecheck for {@link ChatRoomMapTile}
 * @param {ChatRoomMapDoodad} element - The element to check
 * @returns {element is ChatRoomMapTile}
 * @deprecated Use {@link MapDoodadIsTile}
 */
function ChatRoomMapViewIsChatRoomMapTile(element) {
	return element.DoodadType === "Tile";
}

/**
 * Creates an item for the chat room map view
 * @param {ChatRoomMapDoodad} item - The map element to create
 * @param {boolean} [updateRecent]
 * @param {boolean} [readOnly]
 * @returns {Element} - The created item
 */
function ChatRoomMapViewCreateMapElementItem(item, updateRecent=true, readOnly=false) {
	/** @type {Record<string, string>} */
	const buttonStyle = {};
	let imageUrl = null;
	/** @type {MapDataDoodadType} */
	let type = "Tile";
	let isOwned = true;
	let rotation = 0;
	if (MapDoodadIsObject(item)) {
		type = "Object";
		imageUrl = MapGetAssetUrl("Object", item.Type, item.PaletteImage ?? item.Style);
		if (item.Rotation != null) rotation = item.Rotation;
		if ((item.AssetName != null) && (item.AssetGroup != null) && !InventoryAvailable(Player, item.AssetName, item.AssetGroup)) isOwned = false;
	} else if (MapDoodadIsTile(item)) {
		type = "Tile";
		if (item.Rotation != null) rotation = item.Rotation;
		imageUrl = MapGetAssetUrl("Tile", item.Type, item.PaletteImage ?? item.Style);
	} else if (MapDoodadIsEffect(item)) {
		type = "Effect";
		buttonStyle.Background = RgbaArrayToHTMLColor(item.Color);
		imageUrl = null;
	} else {
		console.warn("Unknown map element type: " + JSON.stringify(item));
	}
	const classList = ["element-button-group-button", "chat-room-map-view-item-button"];
	const selected = ChatRoomMapViewEditObject?.ID === item.ID && ChatRoomMapViewEditObject.Type === item.Type;
	if (selected) {
		classList.push("chat-room-map-view-item-selected");
	}
	const element = ElementButton.Create(null, function () {
		ChatRoomMapViewEditorSetSelection(item, type, updateRecent);
	}, {
		image: imageUrl?.endsWith("/Blank.png") != false ? undefined : imageUrl,
	}, {
		button: {
			classList,
			style: buttonStyle,
			attributes: {
				role: "radio",
				disabled: !isOwned || readOnly,
				"aria-hidden": readOnly ? "true" : undefined,
				value: `${type}-${item.Type}-${item.ID}`,
				tabindex: "-1",
				"aria-checked": selected ? "true" : "false",
				"readonly": readOnly ? "true" : undefined
			},
		}
	});

	if (rotation) {
		element.style.setProperty("--rotation", `${rotation}deg`);
	}

	return element;
}

function ChatRoomMapViewGetSelection() {
	let tooltip = null;
	const item = ChatRoomMapViewEditObject;

	/** @type {(string: string) => string} */
	const format = (string) => CommonUncamelize(string).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
	if (item != null)  {

		if (MapDoodadIsObject(item)) {
			tooltip = `${TextGet(`ObjectTypeName${item.Type}`)}/${item.Name ?? format(item.Style)} (${item.ID})`;
		} else if (MapDoodadIsTile(item)) {
			tooltip = `${TextGet(`TileTypeName${item.Type}`)}/${item.Name ?? format(item.Style)} (${item.ID})`;
		} else if (MapDoodadIsEffect(item)) {
			tooltip = `${TextGet(`EffectTypeName${item.Type}`)}/${item.Name ?? "Effect"} ${item.ID}`;
		} else {
			console.warn("Unknown map element type: " + JSON.stringify(item));
		}
		const button = ChatRoomMapViewCreateMapElementItem(item, false, true);
		return [button, ElementCreate({
			tag: "label",
			children: [tooltip]
		})];
	}
	if (ChatRoomMapViewEditSubMode == "") {
		tooltip = ChatRoomMapViewEditMode;
	} else if (ChatRoomMapViewEditMode === "Object") {
		tooltip = ChatRoomMapViewEditSubMode + "/";
	} else if (ChatRoomMapViewEditMode === "Tile") {
		tooltip = ChatRoomMapViewEditSubMode + "/";
	} else if (ChatRoomMapViewEditMode === "Effect") {
		tooltip = ChatRoomMapViewEditSubMode + "/";
	}
	return [ElementCreate({
		tag: "label",
		children: [tooltip]
	})];
}

/**
 * Returns the last 8 recently used items
 * @returns {Element[]}
 */
function ChatRoomMapViewGetRecentItems() {
	return Player.RecentlyUsedMapElements
		.slice(0, ChatRoomMapViewEditorMaxRecentElements)
		.map(item => ChatRoomMapViewCreateMapElementItem(item, false));
}


/**
 * Opens the color picker over the chat log, or closes it if it's open. The chat input is disabled while it's open,
 * and closing it drops the teleport pad color preview.
 * @param {ColorPickerInitOptions} [options] - The color picker options, used when opening it
 * @returns {void}
 */
function ChatRoomMapViewColorPickerToggle(options) {
	const chatInput = /** @type {null | HTMLTextAreaElement} */(ElementWrap("InputChat"));
	if (!ChatRoomMapViewColorPicker) {
		if (ChatRoomMapViewSplitPosition > MainCanvasWidth - ChatRoomMapViewColorPickerMinWidth) {
			ChatRoomMapViewColorPickerSplitRestore = ChatRoomMapViewSplitPosition;
			ChatRoomMapViewSetSplitPosition(MainCanvasWidth - ChatRoomMapViewColorPickerMinWidth);
		}
		CommonPromiseCatch(
			ColorPickerInit({
				...options,
				shape: ChatRoomMapViewColorPickerShape(),
				onExit: (state, save, root) => {
					ChatRoomMapViewColorPickerToggle();
					options?.onExit?.(state, save, root);
				},
			}).then(root => {
				root.classList.add("chat-room-map-view-color-picker");
				ElementSetDataAttribute(root, "ColorTheme", Player.ChatSettings.ColorTheme);
				const backdrop = ElementCreate({
					tag: "div",
					attributes: { id: "chat-room-map-view-color-picker-backdrop" },
				});
				ElementSetDataAttribute(backdrop, "ColorTheme", Player.ChatSettings.ColorTheme);
				root.before(backdrop);
				ChatRoomMapViewColorPickerSyncShape();
			})
		);
		chatInput?.blur();
	} else {
		ChatRoomMapViewTeleportPadPreview = null;
		const root = ElementWrap(ColorPicker.ids.root);
		root?.classList.remove("chat-room-map-view-color-picker");
		root?.removeAttribute("data-colortheme");
		// A hidden picker is screen-generated and would reappear on other screens
		ColorPickerExit(true);
		ElementRemove("chat-room-map-view-color-picker-backdrop");
	}
	ChatRoomMapViewColorPicker = !ChatRoomMapViewColorPicker;
	if (chatInput) chatInput.disabled = ChatRoomMapViewColorPicker;
	if (!ChatRoomMapViewColorPicker && ChatRoomMapViewColorPickerSplitRestore != null) {
		const restore = ChatRoomMapViewColorPickerSplitRestore;
		ChatRoomMapViewColorPickerSplitRestore = null;
		ChatRoomMapViewSetSplitPosition(restore);
	}
}

/**
 * Deactivates the chat room map
 * @returns {void} - Nothing
 */
function ChatRoomMapViewDeactivate() {
	ChatRoomMapViewColorPickerSplitRestore = null;
	ChatRoomMapViewSetSplitPosition(1000);
	ChatRoomMapViewResetColorTool();
	ChatRoomMapViewDestroyElements();
}

function ChatRoomMapViewDestroyElements() {
	document.removeEventListener("blur", ChatRoomMapViewBlur);
	ChatRoomMapViewEndColorEditing();
	if (ChatRoomMapViewColorPicker) ChatRoomMapViewColorPickerToggle();
	else ColorPickerExit(true);
	ElementRemove("chat-room-map-view-color-picker-backdrop");
	ElementRemove("chat-room-map-view-panel");
	ElementRemove("chat-room-map-controls");
}

/**
 * Indicates if the chat room map view is active or not
 * @returns {boolean} - TRUE if the chat room character view is active, false if not
 */
function ChatRoomMapViewIsActive() {
	return ChatRoomIsViewActive(ChatRoomMapViewName);
}

/** @type {ScreenRunHandler} */
function ChatRoomMapViewRun(time) {

	// Syncs the room map data with the server if needed
	ChatRoomMapViewMovementProcess();
	ChatRoomMapViewLeash();
	ChatRoomMapViewTether();
	ChatRoomMapViewUpdateRoomSync();
	ChatRoomMapViewUpdatePlayerSync();
	ChatRoomMapViewUpdateLastMapDataSync();
	if (ChatRoomMapViewKeysPressed.North) {
		ChatRoomMapViewMove("North");
	} else if (ChatRoomMapViewKeysPressed.South) {
		ChatRoomMapViewMove("South");
	} else if (ChatRoomMapViewKeysPressed.West) {
		ChatRoomMapViewMove("West");
	} else if (ChatRoomMapViewKeysPressed.East) {
		ChatRoomMapViewMove("East");
	}
}

/**
 * Returns TRUE if the player can leave from the map
 * @returns {boolean} - True if the player can leave
 */
function ChatRoomMapViewCanLeave() {

	// Out of map mode and if player hasn't checked the immersion option, we allow leaving
	if ((ChatRoomData == null) || (ChatRoomData?.MapData?.Type === "Never") || !ChatRoomMapViewIsActive()) return true;
	if ((Player.MapData == null) || (Player.MapData.Pos.X == null) || (Player.MapData.Pos.Y == null)) return true;
	if ((Player.ImmersionSettings == null) || !Player.ImmersionSettings.ChatRoomMapLeaveOnExit) return true;

	// Scan 2 tiles grid around the player, if there's an exit flag in it, we allow leaving
	for (let X = Player.MapData.Pos.X - 2; X <= Player.MapData.Pos.X + 2; X++)
		for (let Y = Player.MapData.Pos.Y - 2; Y <= Player.MapData.Pos.Y + 2; Y++) {
			let Obj = MapManager.Map.getObject(X, Y);
			if ((Obj != null) && Obj.Exit) return true;
		}

	// If there's no exit at all, we always allow leaving
	let ExitCount = 0;
	// XXX: should move to MapManager because oof
	for (let Obj of AssetsMapDataObjects)
		if ((Obj.Exit === true) && ((ChatRoomData?.MapData?.Objects?.indexOf(String.fromCharCode(Obj.ID)) ?? -1) >= 0))
			ExitCount++;
	if (ExitCount == 0) return true;

	// If nothing allows leaving
	return false;

}

/**
 * Take a screenshot of the current section of the map
 * @returns {void} - Nothing
 */
function ChatRoomMapViewScreenshot() {
	ChatRoomPhoto(0, 0, ChatRoomMapViewSplitPosition, 1000, ChatRoomCharacter);
}

/**
 * Returns TRUE if the player can enter in whisper mode on the current view with the currently focused character
 * @param {Character} C - The character to evaluate
 * @returns {boolean} - TRUE is whipser can be started
 */
function ChatRoomMapViewCanStartWhisper(C) {
	return ChatRoomMapViewCharacterOnWhisperRange(C);
}

/**
 * Handles the reception of the room properties from the server.
 * @returns {void} - Nothing.
 */
function ChatRoomMapViewRoomUpdated() {
	// Leaving admin mid-edit removes the Back button; clear mode so painting cannot stick
	if (!ChatRoomPlayerIsAdmin() && ChatRoomMapViewEditMode !== "") {
		ChatRoomMapViewHideDialogMenu();
		ChatRoomMapViewResetColorTool();
		ChatRoomMapViewEditStarted = false;
		ChatRoomMapViewEditorSetMode("", "");
	}
	const panel = ElementWrap("chat-room-map-view-panel-editor");
	if (panel) {
		if (ChatRoomPlayerIsAdmin()) panel.setAttribute("data-is-admin", "true");
		else panel.removeAttribute("data-is-admin");
	}
	ChatRoomMapViewReloadEditorPanel(false, ChatRoomMapViewLastSearch);
	MapManager.OnMapDataUpdated();
}

/**
 * Gets a index number for the tile and obejct lists and returns the corrosponting coordinates in X and Y
 * @param {number} index - Index number for the tile and object lists
 * @returns {ChatRoomMapPos} - Object containing the resulting x and y coordinates.
 * @deprecated moved to {@link MapIndexToCoordinates}
 */
function ChatRoomMapViewIndexToCoordinates(index) {
	return MapIndexToCoordinates(index);
}

/**
 * Gets coordinates in X and Y and returns the corrosponding index number for the tile and object list
 * @param {number} x - X-coordinate to be translated
 * @param {number} y - Y-coordinate to be translated
 * @returns {number} - Index number for the tile and object lists
 * @deprecated moved to {@link MapCoordinatesToIndex}
 */
function ChatRoomMapViewCoordinatesToIndex(x, y) {
	return MapCoordinatesToIndex(x, y);
}

/**
 * Calculates the visibility mask and audibility mask for the map
 * @deprecated Use {@link MapManager.Map.updatePlayerPerception()}
 * @returns {void} - Nothing
 */
function ChatRoomMapViewCalculatePerceptionMasks() {
	MapManager.Map.updatePlayerPerception();
}

/**
 * Returns the sight range for the current player, based on the blindness level
 * @returns {number} - The number of visible tiles
 */
function ChatRoomMapViewGetSightRange() {
	if (ChatRoomMapViewHasSuperPowers()) return ChatRoomMapViewPerceptionRangeMax;
	return Math.max(ChatRoomMapViewPerceptionRangeMax - Player.GetBlindLevel() * 2, 1);
}

/**
 * Returns the hearing range for the current player, based on the deafness level
 * @returns {number} - The number of tiles
 */
function ChatRoomMapViewGetHearingRange() {
	return Math.max(ChatRoomMapViewPerceptionRangeMax - Player.GetDeafLevel(), 0);
}

/**
 * Returns TRUE if the player can see a character at her sight range
 * @param {Character} C - The character to evaluate
 * @returns {boolean} - TRUE if visible
 */
function ChatRoomMapViewCharacterIsVisible(C) {
	if (!C?.MapData) return false;
	if (!Player?.MapData?.Pos) return false;
	return MapManager.Map.isTileVisible(C.MapData.Pos.X, C.MapData.Pos.Y);
}

/**
 * Returns TRUE if the player can see hear a character at her hearing range
 * @param {Character} C - The character to evaluate
 * @returns {boolean} - TRUE if hearable
 */
function ChatRoomMapViewCharacterIsHearable(C) {
	if (!C?.MapData) return false;
	if (!Player?.MapData?.Pos) return false;
	return MapManager.Map.isTileHearable(C.MapData.Pos.X, C.MapData.Pos.Y);
}

/**
 * Returns TRUE if the player is on whisper range to another character (1 tile)
 * @param {Character} C - The character to evaluate
 * @returns {boolean} - TRUE if on whisper range
 */
function ChatRoomMapViewCharacterOnWhisperRange(C) {
	if ((C == null) || (C.MapData == null) || (C.MapData.Pos == null) || (C.MapData.Pos.X == null) || (C.MapData.Pos.Y == null)) return false;
	if ((Player.MapData == null) || (Player.MapData.Pos.X == null) || (Player.MapData.Pos.Y == null)) return false;
	let Distance = Math.max(Math.abs(Player.MapData.Pos.X - C.MapData.Pos.X), Math.abs(Player.MapData.Pos.Y - C.MapData.Pos.Y));
	return (Distance <= ChatRoomMapViewWhisperRange);
}

/**
 * Returns TRUE if the player is within interaction range of another character
 * @param {Character} C - The character to evaluate
 * @returns {boolean} - TRUE if on interaction range
 */
function ChatRoomMapViewCharacterOnInteractionRange(C) {
	if ((C == null) || (C.MapData == null) || (C.MapData.Pos == null) || (C.MapData.Pos.X == null) || (C.MapData.Pos.Y == null)) return false;
	if ((Player.MapData == null) || (Player.MapData.Pos.X == null) || (Player.MapData.Pos.Y == null)) return false;
	let Distance = Math.max(Math.abs(Player.MapData.Pos.X - C.MapData.Pos.X), Math.abs(Player.MapData.Pos.Y - C.MapData.Pos.Y));
	return (Distance <= ChatRoomMapViewInteractionRange);
}

/**
 * Sets the correct wall tile based on it's surrounding (North-West, North-Center, etc.)
 * @param {boolean} CW - If Center West is a wall
 * @param {boolean} CE - If Center East is a wall
 * @param {boolean} SW - If South West is a wall
 * @param {boolean} SC - If South Center is a wall
 * @param {boolean} SE - If South East is a wall
 * @returns {number} - a number linked on the image to use
 */
function ChatRoomMapViewFindWallEffectTile(CW, CE, SW, SC, SE) {

	if (CW && CE && SW && SC && SE) return 0;
	if (!CW && !CE && !SC) return 1;
	if (!CW && CE && !SC) return 2;
	if (CW && !CE && !SC) return 3;
	if (CW && CE && !SC) return 4;

	if (!CW && !CE && SW && SC && SE) return 5;
	if (!CW && !CE && SW && SC && !SE) return 6;
	if (!CW && !CE && !SW && SC && SE) return 7;

	if (CW && CE && !SW && SC && !SE) return 8;
	if (!CW && CE && !SW && SC && !SE) return 9;
	if (CW && !CE && !SW && SC && !SE) return 10;

	if (!CW && !CE && !SE && SC && !SW) return 11;
	if (CW && !CE && !SE && SC && !SW) return 12;
	if (!CW && CE && !SE && SC && !SW) return 13;

	if (!CW && CE && SE && SC && SW) return 14;
	if (CW && !CE && SE && SC && SW) return 15;

	if (CW && !CE && SW && SC) return 16;
	if (!CW && CE && SC && SE) return 17;

	if (CW && CE && SW && SC && !SE) return 18;
	if (CW && CE && !SW && SC && SE) return 19;

	if (!CW && CE && SW && SC && !SE) return 20;
	if (CW && !CE && !SW && SC && SE) return 21;

	return -1;

}

/**
 * Returns TRUE if the X and Y coordinates is a wall tile, if out of bound we also return TRUE
 * @param {number} x - The X position on the map
 * @param {number} y - The Y position on the map
 * @returns {boolean} - TRUE if it's a wall
 */
function ChatRoomMapViewIsWall(x, y) {
	if ((x < 0) || (y < 0) || (x >= ChatRoomMapViewWidth) || (y >= ChatRoomMapViewHeight)) return true;
	return MapManager.Map.getTile(x,y)?.Type === "Wall";
}

/**
 * Checks for connectivity in 4 directions based on a provided validation function
 * @param {number} X - The X position on the map
 * @param {number} Y - The Y position on the map
 * @param {(tX: number, tY: number) => boolean} Condition - Function that returns true if the position is connected
 * @returns {{ North: boolean, South: boolean, East: boolean, West: boolean }} - The connectivity status
 */
function ChatRoomMapViewGetConnectivityDirections(X, Y, Condition) {
	return {
		North: Condition(X, Y - 1),
		South: Condition(X, Y + 1),
		East: Condition(X + 1, Y),
		West: Condition(X - 1, Y)
	};
}

/**
 * Resolve a connected floor without revealing changes behind fog.
 * @param {ChatRoomMapTile} tile
 * @param {number} x
 * @param {number} y
 * @param {boolean} fogActive
 * @returns {ChatRoomMapTile}
 */
function ChatRoomMapViewResolveTile(tile, x, y, fogActive) {
	if (!tile.ConnectedImage) return tile;
	const neighbors = ChatRoomMapViewGetConnectivityDirections(x, y, (nx, ny) => {
		if (nx < 0 || nx >= ChatRoomMapViewWidth || ny < 0 || ny >= ChatRoomMapViewHeight) return false;
		const index = MapCoordinatesToIndex(nx, ny);
		const id = fogActive && !MapManager.Map.isTileVisible(index) ? ChatRoomMapViewTileFog?.[index] : MapManager.Map.getTileId(index);
		return id === tile.ID;
	});
	return { ...tile, ...tile.ConnectedImage(neighbors) };
}

/**
 * Returns the object located at a X and Y position on the map, or NULL if nothing
 * @param {number} x - The X position on the map
 * @param {number} y - The Y position on the map
 * @returns {ChatRoomMapTile | null} - The object at the position
 * @deprecated since August 2026, use {@link MapManager.Map.getTile}
 */
function ChatRoomMapViewGetTileAtPos(x, y) {
	return MapManager.Map.getTile(x, y);
}

/**
 * Returns the object located at a X and Y position on the map, or NULL if nothing
 * @param {number} x - The X position on the map
 * @param {number} y - The Y position on the map
 * @returns {ChatRoomMapObject | null} - The object at the position
 * @deprecated since August 2026, use {@link MapManager.Map.getObject}
 */
function ChatRoomMapViewGetObjectAtPos(x, y) {
	return MapManager.Map.getObject(x, y);
}

/**
 * True when the player cannot stand on this object right now.
 * @param {ChatRoomMapObject} object
 * @returns {boolean}
 */
function ChatRoomMapViewObjectBlocksStanding(object) {
	return !!object.CanEnter && object.CanEnter("") === false;
}

/**
 * Draws a red X over a cell the player cannot stand on.
 * @param {Rect} rect
 * @returns {void}
 */
function ChatRoomMapViewDrawObstacleMark(rect) {
	const insetX = rect.w * 0.18;
	const insetY = rect.h * 0.18;
	const x0 = rect.x + insetX;
	const y0 = rect.y + insetY;
	const x1 = rect.x + rect.w - insetX;
	const y1 = rect.y + rect.h - insetY;
	MainCanvas.save();
	MainCanvas.beginPath();
	MainCanvas.lineWidth = Math.max(2, Math.min(rect.w, rect.h) * 0.08);
	MainCanvas.lineCap = "round";
	MainCanvas.strokeStyle = "#e02020";
	MainCanvas.moveTo(x0, y0);
	MainCanvas.lineTo(x1, y1);
	MainCanvas.moveTo(x1, y0);
	MainCanvas.lineTo(x0, y1);
	MainCanvas.stroke();
	MainCanvas.restore();
}

/**
 * Returns TRUE if a given position cannot be entered
 * @param {number} X - The X position on the map
 * @param {number} Y - The Y position on the map
 * @returns {boolean} - TRUE if the position is blocked
 */
function ChatRoomMapViewPositionIsBlocked(X, Y) {
	if ((X < 0) || (Y < 0) || (X >= ChatRoomMapViewWidth) || (Y >= ChatRoomMapViewHeight)) return true;
	if (!Player.MapData) return true;
	/** @type {ChatRoomMapDirectionWithEmptySpace} */
	let dir = "";
	if (Player.MapData.Pos.X < X) dir = "East";
	else if (Player.MapData.Pos.X > X) dir = "West";
	else if (Player.MapData.Pos.Y < Y) dir = "South";
	else if (Player.MapData.Pos.Y > Y) dir = "North";
	// We do objects first, and always respect their `CanEnter` return;
	// this is so that an open door on a wall can let you pass
	const O = MapManager.Map.getObject(X, Y);
	if (O && O.CanEnter) {
		return !O.CanEnter(dir);
	}
	const T = MapManager.Map.getTile(X, Y);
	if (T && T.CanEnter) {
		return !T.CanEnter(dir);
	}
	return false;
}

/**
 * Returns TRUE if the fog of war feature is currently activated on the map
 * @returns {boolean} - TRUE if fog of war is active
 */
function ChatRoomMapFogIsActive() {
	return MapManager.Map.hasFogEnabled;
}

/**
 * Returns TRUE if a tile is fully hidden from hide
 * @param {number} X - The X position on the map
 * @param {number} Y - The Y position on the map
 * @returns {boolean} - TRUE if the tile is hidden
 */
function ChatRoomMapViewTileIsHidden(X, Y) {
	return !MapManager.Map.isTileVisible(X, Y) && (ChatRoomMapViewTileFog?.[X + Y * ChatRoomMapViewWidth] == 0);
}

/**
 * Apply a wall "3D" effect on the curent map
 * @param {number} X - The X position on the map
 * @param {number} Y - The Y position on the map
 * @param {number} ScreenX - The X position on the screen
 * @param {number} ScreenY - The Y position on the screen
 * @param {number} TileWidth - The visible width of a tile
 * @param {number} TileHeight - The visible height of a tile
 * @returns {void} - Nothing
 */
function ChatRoomMapViewWallEffect(X, Y, ScreenX, ScreenY, TileWidth, TileHeight) {

	// Find all other walls around the current tile
	let CW = ChatRoomMapViewIsWall(X - 1, Y) || ChatRoomMapViewTileIsHidden(X - 1, Y);
	let CE = ChatRoomMapViewIsWall(X + 1, Y) || ChatRoomMapViewTileIsHidden(X + 1, Y);
	let SW = ChatRoomMapViewIsWall(X - 1, Y + 1) || ChatRoomMapViewTileIsHidden(X - 1, Y + 1);
	let SC = ChatRoomMapViewIsWall(X, Y + 1) || ChatRoomMapViewTileIsHidden(X, Y + 1);
	let SE = ChatRoomMapViewIsWall(X + 1, Y + 1) || ChatRoomMapViewTileIsHidden(X + 1, Y + 1);

	// Finds the proper effect and draws it
	let Effect = ChatRoomMapViewFindWallEffectTile(CW, CE, SW, SC, SE);
	DrawImageResize(MapGetAssetUrl("Tile", "WallEffect", `${Effect}`), Math.floor(ScreenX), Math.floor(ScreenY), Math.ceil(TileWidth), Math.ceil(TileHeight));

}

/**
 * Apply a wall "3D" effect on the curent map
 * @param {number} X - The X position on the map
 * @param {number} Y - The Y position on the map
 * @returns {number} - The effect number
 */
function ChatRoomMapViewFloorWallEffect(X, Y) {

	// No effect on the very last row
	if (Y >= ChatRoomMapViewHeight - 1) return -1;

	// Find the soutern wall positions
	let SW = ChatRoomMapViewIsWall(X - 1, Y + 1);
	let SC = ChatRoomMapViewIsWall(X, Y + 1);
	let SE = ChatRoomMapViewIsWall(X + 1, Y + 1);

	// If here is halfWall
	if (MapManager.Map.getTile(X,Y)?.Style == "HalfWall"){

		//Finds the proper effect and returns it
		if (!SW && SC && !SE) return 11;
		if (!SW && SC && SE) return 12;
		if (SW && SC && !SE) return 13;
		if (SW && SC && SE) return 0;
	}

	// Find the "3D" wall effect and returns it
	if (!SW && SC && !SE) return 50;
	if (!SW && SC && SE) return 51;
	if (SW && SC && !SE) return 52;
	if (SW && SC && SE) return 53;
	return -1;

}

/**
 * Manages collisions, moves the player if she's on a tile that cannot be entered
 * @returns {void} - Nothing
 */
function ChatRoomMapViewCollision() {

	// Exits right away if no player data or the tile is valid to stand there
	if ((Player.MapData == null) || ((Player.MapData.Pos.X == null)) || ((Player.MapData.Pos.Y == null))) return;
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X, Player.MapData.Pos.Y) > 0) return;

	// Since there's a collision, we try to find good spots to move the player
	let Tiles = [];
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X - 1, Player.MapData.Pos.Y) > 0) Tiles.push({ X: Player.MapData.Pos.X - 1, Y: Player.MapData.Pos.Y });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X + 1, Player.MapData.Pos.Y) > 0) Tiles.push({ X: Player.MapData.Pos.X + 1, Y: Player.MapData.Pos.Y });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X, Player.MapData.Pos.Y - 1) > 0) Tiles.push({ X: Player.MapData.Pos.X, Y: Player.MapData.Pos.Y - 1 });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X, Player.MapData.Pos.Y + 1) > 0) Tiles.push({ X: Player.MapData.Pos.X, Y: Player.MapData.Pos.Y + 1 });

	// If we found a tile next to the player
	if (Tiles.length > 0) {
		let Tile = CommonGetRandomItemFromList(Tiles);
		Player.MapData.Pos.X = Tile.X;
		Player.MapData.Pos.Y = Tile.Y;
		// Update the change instantly so other players don't see this player in a wall
		ChatRoomMapViewUpdatePlayerFlag(-ChatRoomMapViewUpdatePlayerTime);
		return;
	}

	// Tries the current tile corners next
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X - 1, Player.MapData.Pos.Y - 1) > 0) Tiles.push({ X: Player.MapData.Pos.X - 1, Y: Player.MapData.Pos.Y - 1 });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X + 1, Player.MapData.Pos.Y - 1) > 0) Tiles.push({ X: Player.MapData.Pos.X + 1, Y: Player.MapData.Pos.Y - 1 });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X - 1, Player.MapData.Pos.Y + 1) > 0) Tiles.push({ X: Player.MapData.Pos.X - 1, Y: Player.MapData.Pos.Y + 1 });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X + 1, Player.MapData.Pos.Y + 1) > 0) Tiles.push({ X: Player.MapData.Pos.X + 1, Y: Player.MapData.Pos.Y + 1 });

	// If we found a tile in the corner of the player
	if (Tiles.length > 0) {
		let Tile = CommonGetRandomItemFromList(Tiles);
		Player.MapData.Pos.X = Tile.X;
		Player.MapData.Pos.Y = Tile.Y;
		// Update the change instantly so other players don't see this player in a wall
		ChatRoomMapViewUpdatePlayerFlag(-ChatRoomMapViewUpdatePlayerTime);
		return;
	}

	// Tries 2 tiles away next
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X - 2, Player.MapData.Pos.Y) > 0) Tiles.push({ X: Player.MapData.Pos.X - 2, Y: Player.MapData.Pos.Y });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X + 2, Player.MapData.Pos.Y) > 0) Tiles.push({ X: Player.MapData.Pos.X + 2, Y: Player.MapData.Pos.Y });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X, Player.MapData.Pos.Y - 2) > 0) Tiles.push({ X: Player.MapData.Pos.X, Y: Player.MapData.Pos.Y - 2 });
	if (ChatRoomMapViewCanEnterTile(Player.MapData.Pos.X, Player.MapData.Pos.Y + 2) > 0) Tiles.push({ X: Player.MapData.Pos.X, Y: Player.MapData.Pos.Y + 2 });

	// If we found a tile next to the player
	if (Tiles.length > 0) {
		let Tile = CommonGetRandomItemFromList(Tiles);
		Player.MapData.Pos.X = Tile.X;
		Player.MapData.Pos.Y = Tile.Y;
		// Update the change instantly so other players don't see this player in a wall
		ChatRoomMapViewUpdatePlayerFlag(-ChatRoomMapViewUpdatePlayerTime);
		return;
	}

}

/**
 * Find the first {@link ChatRoomCharacter} members at the specified X & Y position
 * @param {number} X - The X position on the screen
 * @param {number} Y - The Y position on the screen
 * @returns {null | OnlineCharacter} A character at the specified X & Y position or, if none can be found, `null`
 */
function ChatRoomMapViewGetCharacterAtPos(X, Y) {
	if ((X < 0) || (Y < 0) || (X >= ChatRoomMapViewWidth) || (Y >= ChatRoomMapViewHeight)) return null;
	return ChatRoomMapViewCharacterMap.get(X + Y * ChatRoomMapViewWidth)?.[0] ?? null;
}

/**
 * Returns a object that contains the entry flag's position with x and y parameters or null if no entry flag is set
 * @returns {ChatRoomMapPos|null}
 */
function ChatRoomMapViewGetEntryFlagPosition() {
	if (!ChatRoomData?.MapData?.Objects) return null;

	const index = ChatRoomData?.MapData?.Objects.indexOf(String.fromCharCode(ChatRoomMapViewObjectEntryID));
	if (index < 0) return null;

	return MapIndexToCoordinates(index);
}

/**
 * Gets the image of an object drawn with its layers, the colorable ones tinted.
 * Colorizing reads every pixel, so the composed images are cached.
 * @param {ChatRoomMapObject} obj - The object to draw
 * @param {string} imageName - The image name, as returned by the object's `BuildImageName`
 * @param {readonly HexColor[]} colors - One color per colorable layer
 * @returns {string | HTMLCanvasElement} - The composed image, or the plain image URL while the layers are not available
 */
function ChatRoomMapViewGetColoredObjectImage(obj, imageName, colors) {
	const plainUrl = MapGetAssetUrl("Object", obj.Type, imageName);
	const layers = obj.Layers ?? [];
	if (!layers.some(layer => layer.IsColorable)) return plainUrl;

	const key = `${plainUrl}|${colors.join(",")}`;
	const cached = ChatRoomMapViewColoredImages.get(key);
	if (cached) return cached;

	/** @type {{ img: ImageBitmap, color: HexColor | null }[]} */
	const images = [];
	let colorIndex = 0;
	for (const layer of layers) {
		const img = DrawGetImage(layer.Name ? MapGetAssetUrl("Object", obj.Type, `${imageName}_${layer.Name}`) : plainUrl);
		if (!img) return plainUrl;
		images.push({ img, color: layer.IsColorable ? colors[colorIndex++] : null });
	}

	const canvas = document.createElement("canvas");
	canvas.width = images[0].img.width;
	canvas.height = images[0].img.height;
	const ctx = canvas.getContext("2d");
	if (!ctx) return plainUrl;
	for (const { img, color } of images) {
		if (color) {
			DrawImageEx(img, ctx, 0, 0, { HexColor: color, FullAlpha: true });
		} else {
			ctx.drawImage(img, 0, 0);
		}
	}

	if (ChatRoomMapViewColoredImages.size >= 200) ChatRoomMapViewColoredImages.clear();
	ChatRoomMapViewColoredImages.set(key, canvas);
	return canvas;
}

/**
 * Draw the map grid and character on screen
 * @param {number} Left - The X position on the screen
 * @param {number} Top - The Y position on the screen
 * @param {number} Width - The width size of the drawn map
 * @param {number} Height - The height size of the drawn map
 * @returns {void} - Nothing
 */
function ChatRoomMapViewDrawGrid(Left, Top, Width, Height) {

	ChatRoomMapViewCharacterMap.clear();
	for(let C of ChatRoomCharacter) {
		if (!C.MapData?.Pos) continue;
		const index = C.MapData.Pos.X + C.MapData.Pos.Y * ChatRoomMapViewWidth;
		const stack = ChatRoomMapViewCharacterMap.get(index);
		if (!stack) {
			ChatRoomMapViewCharacterMap.set(index, [C]);
		} else if (C.IsPlayer()) {
			stack.unshift(C);
		} else {
			stack.push(C);
		}
	}
	/** @type {{ stack: OnlineCharacter[], x: number, y: number, charX: number, charY: number }[]} */
	const sharedTiles = [];
	/** @type {{ C: OnlineCharacter, x: number, y: number }[]} */
	const drawnCharacters = [];
	// While a teleport pad's menu is open, the pad and where it sends to are outlined
	const padMenuIndex = ChatRoomMapViewTeleportPadIndex != null && !ChatRoomMapViewDialogMenu?.hidden ? ChatRoomMapViewTeleportPadIndex : null;
	const padDestination = padMenuIndex != null ? MapManager.Map.getTeleporterDestination(padMenuIndex) : null;

	// Manages collisions, moves the player if she's on a tile that cannot be entered
	ChatRoomMapViewCollision();

	// Defines the width and height of the visible tile
	const TileSize = Height / Math.max(ChatRoomMapViewPerceptionRange * 2+1,1);
	const characterZoom = TileSize * 1.8 / 1000;
	const EditSize = (ChatRoomMapViewEditRange - 1) * TileSize;
	const activeTool = ChatRoomMapViewGetActiveTool();
	let FogActive = ChatRoomMapFogIsActive();

	const MaxRangeX = Math.ceil(Width / (2 * TileSize)) + 1;
	const MaxRangeY = Math.ceil(Height / (2 * TileSize)) + 1;

	const OffsetX = (Width - TileSize) / 2;
	const OffsetY = (Height - TileSize) / 2;

	// Clears the tile and character selection
	ChatRoomMapViewEditSelection = [];
	ChatRoomMapViewFocusedCharacter = /** @type {never} */ (null);
	ChatRoomMapViewHoveredCharacter = null;

	// Prepares the fog if needed
	if (!ChatRoomMapViewTileFog || ChatRoomMapViewTileFog.length != ChatRoomMapViewWidth * ChatRoomMapViewHeight) {
		ChatRoomMapViewTileFog = new Uint16Array(ChatRoomMapViewWidth * ChatRoomMapViewHeight);
	}
	if (!ChatRoomMapViewObjectFog || ChatRoomMapViewObjectFog.length != ChatRoomMapViewWidth * ChatRoomMapViewHeight) {
		ChatRoomMapViewObjectFog = new Uint16Array(ChatRoomMapViewWidth * ChatRoomMapViewHeight);
	}

	const { X: PlayerX = 0, Y: PlayerY = 0 } = Player.MapData?.Pos ?? {};

	// Objects an admin made wider than their tile are drawn again over the next tiles' floor, so it doesn't cover them
	/** @type {{ draw: () => void, right: number }[]} */
	let rowOverflow = [];
	let rowY = -1;

	// For each tiles in the grid
	for (let Pos = 0; Pos < ChatRoomMapViewWidth * ChatRoomMapViewHeight; Pos++) {

		// Find the X & Y position of the grid
		const { X, Y } = MapIndexToCoordinates(Pos);
		if (Y !== rowY) {
			rowOverflow = [];
			rowY = Y;
		}

		// Only process if the X & Y are within the visible sight range
		if ((Math.abs(X - PlayerX) > MaxRangeX) || (Math.abs(Y - PlayerY) > MaxRangeY)) continue;

		// Defines the screen X and Y positions, player tile centered in the drawing area
		let ScreenX = (X - PlayerX) * TileSize + OffsetX;
		let ScreenY = (Y - PlayerY) * TileSize + OffsetY;

		// If this tile's coordinates are out of the view range, we don't have to bother with it.
		if ((ScreenX < - TileSize) || (ScreenX >= Width) || (ScreenY < - TileSize) || (ScreenY >= Height)) continue;

		// Drawing variables
		const TileCanvasX = Left + ScreenX;
		const TileCanvasY = Top + ScreenY;
		let FloorWallEffect = -1;
		let TileID = MapManager.Map.getTileId(Pos) ?? -1; //ChatRoomData?.MapData?.Tiles?.charCodeAt(Pos) ?? -1;
		let TileData = null;
		let TileImage = null;
		/** @type {ChatRoomMapObject | null} */
		let ObjectData = null;
		/** @type {null | DrawSource} */
		let ObjectImage = null;
		/** @type {RectTuple | null} */
		let objectRect = null;
		let objectSize = 1;
		let objectRotation = 0;

		// Out of sight, we draw the fog
		let Fog = false;
		if (FogActive && !MapManager.Map.isTileVisible(Pos)) {
			if (ChatRoomMapViewTileFog[Pos] == 0) {
				DrawImageResize(MapGetAssetUrl("Tile", "Fog", "Full"), Math.floor(TileCanvasX), Math.floor(TileCanvasY), Math.ceil(TileSize), Math.ceil(TileSize));
				continue;
			}
			TileID = ChatRoomMapViewTileFog[Pos];
			Fog = true;
		}

		// Finds the tile to draw and keeps it
		TileData = MapDataTiles.get(TileID);

		// Draw the tile on the grid
		if (TileData) {
			TileData = ChatRoomMapViewResolveTile(TileData, X, Y, FogActive);
			const url = MapGetDoodadAssetUrl(TileData);
			TileImage = url ? DrawGetImage(url) : undefined;
			if (TileImage) {
				const { Width: WidthScale = 1, Height: HeightScale = 1, Rotation, Left: TileLeft = 0, Top: TileTop = 0 } = TileData;
				const width = Math.ceil(TileSize * WidthScale);
				const height = Math.ceil(TileSize * HeightScale);
				const x = Math.floor(TileCanvasX) + TileSize * TileLeft;
				const y = Math.floor(TileCanvasY) + TileSize * TileTop;
				DrawImageResize(TileImage, x, y, width, height, {Rotation});
			}

			if (TileData.Type == "Wall") ChatRoomMapViewWallEffect(X, Y, Left + ScreenX, Top + ScreenY, Math.ceil(TileSize), Math.ceil(TileSize));
			else FloorWallEffect = ChatRoomMapViewFloorWallEffect(X, Y);
		}
		for (const { draw, right } of rowOverflow) {
			if (right <= TileCanvasX) continue;
			MainCanvas.save();
			MainCanvas.beginPath();
			MainCanvas.rect(TileCanvasX, 0, TileSize, MainCanvas.canvas.height);
			MainCanvas.clip();
			draw();
			MainCanvas.restore();
		}

		// Finds the object and updates the fog data
		let ObjectID = Fog ? ChatRoomMapViewObjectFog[Pos] : MapManager.Map.getObjectId(Pos) ?? -1;
		ChatRoomMapViewTileFog[Pos] = TileID;
		ChatRoomMapViewObjectFog[Pos] = ObjectID;

		// Draw the non blank object next
		if (ObjectID > ChatRoomMapViewObjectStartID) {
			const Obj = MapDataObjects.get(ObjectID);
			// No object to draw here
			if (!Obj) continue;

			let Char = ChatRoomMapViewGetCharacterAtPos(X, Y);
			let shouldRender = true;
			if (Obj.Type == "WallDecoration") shouldRender = !ChatRoomMapViewTileIsHidden(X, Y + 1);
			else if (Obj.Type === "EmptySpace") shouldRender = false;
			else if (Obj.IsVisible && !ChatRoomMapViewHasSuperPowers() && !Obj.IsVisible()) shouldRender = false;
			else if (Char && Obj?.AssetGroup && Obj?.AssetName && InventoryIsWorn(Char, Obj.AssetGroup, Obj.AssetName)) shouldRender = false;

			if (shouldRender) {
				let ImageName = Obj.BuildImageName?.(X, Y) ?? Obj.Style;
				if (Char && Obj.OccupiedStyle) ImageName = Obj.OccupiedStyle;
				ObjectData = Obj;
				const previewColors = ChatRoomMapViewColorPreview?.Index === Pos && ChatRoomMapViewColorPreview.Colors.length === MapGetColorableLayers(Obj).length
					? ChatRoomMapViewColorPreview.Colors
					: null;
				const color = Obj.BuildImageColor?.(X, Y);
				const opacity = color?.length === 9 ? parseInt(color.slice(7), 16) / 255 : 1;
				// While building, admins get a faint circle around objects colored nearly invisible so they can find them
				const building = ["Tile", "Object", "Effect"].includes(ChatRoomMapViewEditMode)
					|| (ChatRoomMapViewTeleportPadIndex === X + Y * ChatRoomMapViewWidth && !ChatRoomMapViewDialogMenu?.hidden);
				const nearlyInvisible = opacity < 0.3 && building && ChatRoomPlayerIsAdmin();

				// A remembered object seen through the fog may no longer be the one placed there
				const settings = ObjectID === MapManager.Map.getObjectId(Pos) ? MapManager.Map.getObjectSettings(Pos) : null;
				objectSize = (settings?.Size ?? MapObjectDefaultSize) / 100;
				objectRotation = (Obj.Rotation ?? 0) + (settings?.Rotation ?? 0);
				const width = TileSize * (Obj.Width ?? 1);
				const height = TileSize * (Obj.Height ?? 1);
				const rect = /** @type {RectTuple} */ ([
					Math.floor(Left + ScreenX + TileSize * (Obj.Left ?? 0) + width * (1 - objectSize) / 2),
					Math.floor(Top + ScreenY + TileSize * (Obj.Top ?? 0) + height * (1 - objectSize)),
					Math.ceil(width * objectSize),
					Math.ceil(height * objectSize),
				]);
				objectRect = rect;
				const url = MapGetAssetUrl("Object", Obj.Type, ImageName);
				let image = color ? ChatRoomMapViewGetColoredImage(url, CommonColorTrimAlpha(color)) : url;
				if (previewColors || settings?.Colors) {
					image = ChatRoomMapViewGetColoredObjectImage(Obj, ImageName, previewColors ?? MapGetObjectLayerColors({ X, Y }, Obj));
				}
				if (settings?.Decal) image = ChatRoomMapViewGetDecalObjectImage(Obj, image, settings.Decal, settings.DecalColor);
				ObjectImage = image;
				const draw = () => DrawImageResize(image, ...rect, { Rotation: objectRotation, Alpha: opacity });
				draw();
				if (nearlyInvisible) DrawCircle(Left + ScreenX + TileSize / 2, Top + ScreenY + TileSize / 2, TileSize * 0.47, 1.5, "#FFFFFF80");
				const angle = objectRotation * Math.PI / 180;
				const right = rect[0] + (rect[2] + Math.abs(rect[2] * Math.cos(angle)) + Math.abs(rect[3] * Math.sin(angle))) / 2;
				if (settings && right > TileCanvasX + TileSize) rowOverflow.push({ draw, right });

			}
			// While placing empty space, show what currently blocks standing, including an impassable cell with no sprite
			if (!Fog && ChatRoomMapViewEditMode === "Object" && ChatRoomMapViewEditSubMode === "EmptySpace" && ChatRoomMapViewObjectBlocksStanding(Obj)) {
				ChatRoomMapViewDrawObstacleMark({ x: Left + ScreenX, y: Top + ScreenY, w: TileSize, h: TileSize });
			}
		}

		const leftMousePos = Left + ScreenX - EditSize;
		const topMousePos = Top + ScreenY - EditSize;
		const mouseInTile = MouseIn(leftMousePos, topMousePos, EditSize + TileSize, EditSize + TileSize);
		const mouseOverButtons = ChatRoomPlayerIsAdmin() && MouseIn(790, 860, 60, 60)
			|| MouseIn(860, 860, 60, 60)
			|| MouseIn(790, 930, 60, 60)
			|| MouseIn(860, 930, 60, 60)
			|| MouseIn(930, 930, 60, 60);

		// Keeps the tile as selected if the mouse is within selection
		const DrawSelectionRect = (activeTool != null && activeTool.canPaint() && mouseInTile && !mouseOverButtons);

		// For each characters in the chat room (don't draw when there's fog)
		if (!Fog) {
			let C = ChatRoomMapViewGetCharacterAtPos(X, Y);
			if (C) {

				// Tiles drawn afterwards cover whatever sticks out of the cell, so only the avatar is drawn here
				const charX = Left + ScreenX + (TileSize * 0.05);
				const charY = Top + ScreenY - (TileSize * 0.85);
				DrawCharacter(C, charX, charY, characterZoom, {
					drawName: false,
					drawStatusBubble: false,
					drawArousalMeter: false,
					drawOverlay: false,
				});
				drawnCharacters.push({ C, x: charX, y: charY });
				const stack = ChatRoomMapViewCharacterMap.get(X + Y * ChatRoomMapViewWidth);
				if (stack && stack.length > 1) {
					sharedTiles.push({
						stack,
						x: Left + ScreenX + TileSize / 2,
						y: charY,
						charX,
						charY,
					});
				}

				// Keeps the character under the cursor
				if ((MouseX >= charX) && (MouseX <= Left + ScreenX + (TileSize * 0.95)) && (MouseY >= charY) && (MouseY <= Top + ScreenY + (TileSize * 0.95))) {
					ChatRoomMapViewHoveredCharacter = {
						C: C,
						X: charX,
						Y: charY,
						Zoom: characterZoom,
					};
					ChatRoomMapViewFocusedCharacter = /** @type {never} */ (ChatRoomMapViewHoveredCharacter.C);
					ChatRoomMapViewFocusedCharacterX = /** @type {never} */ (ChatRoomMapViewHoveredCharacter.X);
					ChatRoomMapViewFocusedCharacterY = /** @type {never} */ (ChatRoomMapViewHoveredCharacter.Y);
				}

				// Draw the water effect if character stands in water
				if (TileImage != null && TileData != null && TileData.Type == "Water") {
					const Transparency = (TileData.Transparency) ? TileData.Transparency : 0.0;
					const TransparencyCutoutHeight = (TileData.TransparencyCutoutHeight) ? TileData.TransparencyCutoutHeight : 1.0;
					DrawImageEx(TileImage, MainCanvas, TileCanvasX, TileCanvasY, {Width: TileSize, Height: TileSize, Alpha: Transparency, AlphaMasks: [[TileCanvasX, TileCanvasY, TileImage.width, TileImage.height * TransparencyCutoutHeight]]});
				}

				// Draw the transparency effect for objects
				if (TileImage && ObjectImage != null && ObjectData?.Transparency != null && ObjectData.TransparencyCutoutHeight != null && objectRect) {
					const [imgX, imgY, w, h] = objectRect;
					const wa = Math.ceil(TileImage.width * 2 * (ObjectData.Width ?? 1) * objectSize);
					const ha = Math.ceil(TileImage.height * ObjectData.TransparencyCutoutHeight * (ObjectData.Height ?? 1) * objectSize);
					DrawImageEx(ObjectImage, MainCanvas, imgX, imgY, {
						Width: w,
						Height: h,
						Alpha: ObjectData.Transparency,
						AlphaMasks: [[imgX, imgY, wa, ha]],
						Rotation: objectRotation,
					});
				}

			}
		}

		// Draw the floor wall effect and rectancle if needed at the end
		if (FloorWallEffect != -1) DrawImageResize(MapGetAssetUrl("Tile", "WallEffect", `${FloorWallEffect}`), Math.floor(ScreenX), Math.floor(ScreenY), Math.ceil(TileSize), Math.ceil(TileSize));
		if (DrawSelectionRect && activeTool) DrawEmptyRect(Left + ScreenX, Top + ScreenY, TileSize, TileSize, activeTool.selectionColor, 3);
		if (padMenuIndex === X + Y * ChatRoomMapViewWidth) DrawEmptyRect(Left + ScreenX, Top + ScreenY, TileSize, TileSize, "white", 2);
		if (padDestination?.X === X && padDestination?.Y === Y) DrawEmptyRect(Left + ScreenX, Top + ScreenY, TileSize, TileSize, "cyan", 5);
		if (ChatRoomMapViewTeleportPadPicking && MouseIn(Left + ScreenX, Top + ScreenY, TileSize, TileSize)) DrawRect(Left + ScreenX, Top + ScreenY, TileSize, TileSize, "#00FFFF60");

	}

	// Placed like the tiles and characters, which are centered in the map's width since it can be resized
	ChatRoomMapViewDrawTethers(
		pos => [
			Left + (pos.X - PlayerX) * TileSize + OffsetX,
			Top + (pos.Y - PlayerY) * TileSize + OffsetY,
		],
		TileSize,
		TileSize,
	);

	for (let X = 0; X < ChatRoomMapViewWidth; X++) {
		for (let Y = 0; Y < ChatRoomMapViewHeight; Y++) {
			const tileEffects = MapManager.Map.getEffects(X, Y);
			if ((Math.abs(X - PlayerX) > MaxRangeX) || (Math.abs(Y - PlayerY) > MaxRangeY)) continue;

			// Calculate Screen Positions
			let currentX = Left + (X - PlayerX) * TileSize + OffsetX;
			let currentY = Top + (Y - PlayerY) * TileSize + OffsetY;

			// Bounds Check
			if (
				currentX < 0 ||
				currentX >= Width ||
				currentY < 0 ||
				currentY >= Height
			)
				continue;

			// Pixel Snapping (Prevents gaps and borders)
			const nextX =
				Left +
				(X + 1 - PlayerX) * TileSize +
				OffsetX;
			const nextY =
				Top +
				(Y + 1 - PlayerY) * TileSize +
				OffsetY;

			const drawX = Math.floor(currentX);
			const drawY = Math.floor(currentY);
			const drawW = Math.floor(nextX) - drawX;
			const drawH = Math.floor(nextY) - drawY;
			/**
			 * @type {[number, number, number, number]}
			 */
			const drawRect = [drawX, drawY, drawW, drawH];

			// Currently we only have simple effects, so we can
			// draw all the effects as simple rects. In the future, we must
			// implement a special rendering function which would check the effect's Type
			// and draw it appropriately.
			for (const effect of tileEffects) {
				DrawRect(...drawRect, RgbaArrayToHTMLColor(effect.Color));
			}
		}
	}

	// For each tiles in the grid, we draw the fog
	if (FogActive && !ChatRoomMapViewHasSuperPowers())
		for (let Pos = 0; Pos < ChatRoomMapViewWidth * ChatRoomMapViewHeight; Pos++) {

			// Find the X & Y position of the grid
			const { X, Y }= MapIndexToCoordinates(Pos);


			// Only process if the X & Y are within the visible sight range
			if ((Math.abs(X - PlayerX) > MaxRangeX) || (Math.abs(Y - PlayerY) > MaxRangeY)) continue;

			// Defines the screen X and Y positions
			let ScreenX = (X - PlayerX) * TileSize + OffsetX;
			let ScreenY = (Y - PlayerY) * TileSize + OffsetY;

			// If this tile's coordinates are out of the view range, we don't have to bother with it
			if ((ScreenX < -TileSize) || (ScreenX >= Width) || (ScreenY < -TileSize) || (ScreenY >= Height)) continue;

			// Out of sight and with known data, we draw the half fog effect
			if (!MapManager.Map.isTileVisible(Pos))
				if (ChatRoomMapViewTileFog[Pos] > 0)
					DrawImageResize(MapGetAssetUrl("Tile", "Fog", "Half"), Math.floor(ScreenX), Math.floor(ScreenY), Math.ceil(TileSize), Math.ceil(TileSize));
		}

	// Status, arousal and game icons are drawn once the grid is done, so later tiles do not cover them
	const showArousalMeter = ChatRoomHideIconState <= ChatRoomHideIconStateType.NO_ICONS;
	for (const drawn of drawnCharacters) {
		if (drawn.C.FixedImage != null) continue;
		DrawCharacter(drawn.C, drawn.x, drawn.y, characterZoom, {
			drawAvatar: false,
			drawName: false,
			drawStatusBubble: true,
			drawArousalMeter: showArousalMeter,
			drawOverlay: showArousalMeter,
		});
	}

	// Name tags to pick each character sharing a tile, hidden while editing since clicks place doodads then
	ChatRoomMapViewNameTags = [];
	MainCanvas.font = CommonGetFont(24);
	if (!activeTool || !activeTool.canPaint()) {
		/** @type {{ C: OnlineCharacter, name: string, rect: RectTuple, charX: number, charY: number, zoom: number }[]} */
		const placed = [];
		/** @type {(rect: RectTuple) => boolean} */
		const overlaps = (rect) => placed.some(tag => RectOverlapsWithRect(rect, tag.rect));
		const tagHeight = 36;
		for (const shared of sharedTiles.sort((a, b) => a.y - b.y)) {
			const tags = shared.stack.map(C => {
				const name = CharacterNickname(C);
				return { C, name, width: Math.min(TileSize * 3, Math.max(80, MainCanvas.measureText(name).width + 24)) };
			});
			tags.sort((a, b) => b.width - a.width);
			let tagY = shared.y;
			for (const tag of tags) {
				let tagX = CommonClamp(shared.x - tag.width / 2, Left, Left + Width - tag.width);
				tagY -= tagHeight + 3;
				// A tag covering one already placed moves up, or to the side when there's no room left above
				for (let tries = 0; tries < 40 && (tagY < Top || overlaps([tagX, tagY, tag.width, tagHeight])); tries++) {
					if (tagY - tagHeight - 3 >= Top) {
						tagY -= tagHeight + 3;
					} else {
						tagY = shared.y - tagHeight - 3;
						tagX = CommonClamp(tagX + tag.width + 6, Left, Left + Width - tag.width);
					}
				}
				tagY = Math.max(Top, tagY);
				placed.push({ C: tag.C, name: tag.name, rect: [tagX, tagY, tag.width, tagHeight], charX: shared.charX, charY: shared.charY, zoom: characterZoom });
			}
		}
		for (const tag of placed) {
			const [x, y, width, height] = tag.rect;
			const hover = MouseIn(x, y, width, height);
			const color = CommonIsColor(tag.C.LabelColor) ? tag.C.LabelColor : "White";
			DrawRect(x, y, width, height, hover ? "#505050E0" : "#000000B0");
			DrawEmptyRect(x, y, width, height, tag.C.IsPlayer() ? "Cyan" : color, 2);
			DrawTextFit(tag.name, x + width / 2, y + height / 2 + 1, width - 12, color, "Black");
			ChatRoomMapViewNameTags.push({ C: tag.C, rect: tag.rect, charX: tag.charX, charY: tag.charY, zoom: tag.zoom });
			if (hover) {
				ChatRoomMapViewHoveredCharacter = { C: tag.C, X: tag.charX, Y: tag.charY, Zoom: tag.zoom, nameTag: true };
				ChatRoomMapViewFocusedCharacter = /** @type {never} */ (tag.C);
				ChatRoomMapViewFocusedCharacterX = /** @type {never} */ (tag.charX);
				ChatRoomMapViewFocusedCharacterY = /** @type {never} */ (tag.charY);
			}
		}
	}
	MainCanvas.font = CommonGetFont(36);

	// Sprite hover draws the nickname and status icons. A name tag already shows the name, so it does not.
	if (ChatRoomMapViewHoveredCharacter && !ChatRoomMapViewHoveredCharacter.nameTag) {
		const { C, X, Y, Zoom } = ChatRoomMapViewHoveredCharacter;
		DrawCharacterName(C, X, Y, Zoom, { fontSizeZoom: 1.0 });
		ChatRoomDrawCharacterStatusIcons(C, X, Y, Zoom);
	}

}

/**
 * Sets the next update flag for the room if it's not already set, the delay is 5 seconds
 * @returns {void} - Nothing
 * @deprecated since August 2026, {@link MapManager.Map.updateGlobalMapData} handles map updates
 */
function ChatRoomMapViewUpdateFlag() {}

/**
 * Sets the next update flags for the player if it's not already set, the delay is 1 seconds for live data and 10 seconds for last map data
 * @param {number} UpdateTimeOffset - A offset for the update time. This can be positive to increase the update time or negative to reduce it.
 * @returns {void} - Nothing
 */
function ChatRoomMapViewUpdatePlayerFlag(UpdateTimeOffset = 0) {
	if (ChatRoomMapViewUpdatePlayerNext == null)
		ChatRoomMapViewUpdatePlayerNext = CommonTime() + ChatRoomMapViewUpdatePlayerTime + UpdateTimeOffset;
	if (Player.ImmersionSettings && Player.ImmersionSettings.ReturnToChatRoom && (ChatRoomMapViewUpdateLastMapDataNext == null))
		ChatRoomMapViewUpdateLastMapDataNext = CommonTime() + 10000;
}

/**
 * Schedule a map update to be sent to the server.
 *
 * The update will only happen once at the end of a 5s period.
 * Do note that calling {@link MapManager.Map.updateGlobalMapData()} will also
 * cause an update to be sent out, while making sure the data we're sending *is*
 * the current map data.
 *
 * @returns {void} - Nothing
 */
var ChatRoomMapViewScheduleMapUpdate = CommonDebounce(5_000, () => {
	if (!ChatRoomData) return;
	if (!ChatRoomPlayerIsAdmin()) return;
	ServerSend("ChatRoomAdmin", { MemberNumber: Player.ID, Room: ChatRoomGetSettings(ChatRoomData), Action: "Update" });
});

/**
 * Updates the room data if needed
 * @deprecated Use {@link ChatRoomMapViewScheduleMapUpdate}
 * @returns {void} - Nothing
 */
function ChatRoomMapViewUpdateRoomSync() {

}

/**
 * Updates the player map data if needed
 * @returns {void} - Nothing
 */
function ChatRoomMapViewUpdatePlayerSync() {
	if (!Player.MapData) return;
	if ((ChatRoomMapViewUpdatePlayerNext == null) || (ChatRoomMapViewUpdatePlayerNext > CommonTime())) return;
	ChatRoomMapViewUpdatePlayerNext = null;
	ServerSend("ChatRoomCharacterMapDataUpdate", Player.MapData);
}

/**
 * Updates a character's map data
 * @param {ServerMapDataResponse} data - Data object containing the new character map data.
 * @returns {void} - Nothing.
 */
function ChatRoomMapViewSyncMapData(data) {
	// Exits if we're not in a room
	if (!ChatRoomData) return;

	// Exit if the packet is invalid
	if (!CommonIsObject(data) || typeof data.MemberNumber !== "number") return;

	const char = ChatRoomCharacter.find(c => c.MemberNumber === data.MemberNumber);
	if (!char || char.IsPlayer()) return;

	// Assigns the MapData to the chatroom character
	char.MapData = ServerAccountDataSyncedValidate.MapData(data.MapData, char);
	ChatRoomMapViewTetherAnnounce(char);
}

/**
 * Updates the player last map data if needed
 * @returns {void} - Nothing
 */
function ChatRoomMapViewUpdateLastMapDataSync() {
	if ((ChatRoomMapViewUpdateLastMapDataNext == null) || (ChatRoomMapViewUpdateLastMapDataNext > CommonTime())) return;
	ChatRoomMapViewUpdateLastMapDataNext = null;
	ServerAccountUpdate.QueueData({ LastMapData: Player.MapData }, true);
}

/**
 * Characters can stand together on a shared object (teleport pads), where a teleport pad sends to,
 * and on the tiles right around them, so a group arriving at once can always walk off
 * @param {number} X - The X position on the map
 * @param {number} Y - The Y position on the map
 * @returns {boolean} - TRUE if more than one character can stand on that tile
 */
function ChatRoomMapViewTileIsShared(X, Y) {
	for (let dX = -1; dX <= 1; dX++) {
		for (let dY = -1; dY <= 1; dY++) {
			if (X + dX < 0 || Y + dY < 0 || X + dX >= ChatRoomMapViewWidth || Y + dY >= ChatRoomMapViewHeight) continue;
			const config = MapManager.Map.getObjectConfig(X + dX, Y + dY);
			if ((config?.Type === "Teleporter" && config.Shared) || MapManager.Map.isTeleporterDestination(X + dX, Y + dY)) return true;
		}
	}
	return false;
}

/**
 * Gets a map object image colorized the way clothes are, it's only colorized once and then reused
 * @param {string} url - The image
 * @param {HexColor} color - The color
 * @returns {DrawSource} - The colorized image, or the image itself while it's still loading
 */
function ChatRoomMapViewGetColoredImage(url, color) {
	const key = url + color;
	const cached = ChatRoomMapViewColoredImages.get(key);
	if (cached) return cached;
	const image = DrawGetImage(url);
	if (!image) return url;
	const canvas = document.createElement("canvas");
	canvas.width = image.width;
	canvas.height = image.height;
	const context = canvas.getContext("2d");
	if (!context) return url;
	DrawImageEx(image, context, 0, 0, { HexColor: color, FullAlpha: true });
	// The color picker makes a new color with every move, those don't all need to stay
	if (ChatRoomMapViewColoredImages.size >= 200) ChatRoomMapViewColoredImages.clear();
	ChatRoomMapViewColoredImages.set(key, canvas);
	return canvas;
}

/**
 * Sends the player from the teleport pad she's standing on to where it points, if she can stand there
 * @returns {boolean} - TRUE if the player was teleported
 */
function ChatRoomMapViewTeleportPad() {
	if (Player.X < 0 || Player.Y < 0) return false;
	const destination = MapManager.Map.getTeleporterDestination(Player.X, Player.Y);
	if (!destination || !ChatRoomMapViewCanEnterTile(destination.X, destination.Y)) return false;
	ChatRoomMapViewSetMapViewMovement(null);
	Player.Position = destination;
	return true;
}

/**
 * Processes the character movement when the timer has expired
 * @returns {void} - Nothing
 */
function ChatRoomMapViewMovementProcess() {
	if (!Player.MapData || !ChatRoomMapViewMovement || ChatRoomMapViewMovement.TimeEnd > CommonTime()) return;
	Player.MapData.Pos.X = ChatRoomMapViewMovement.X;
	Player.MapData.Pos.Y = ChatRoomMapViewMovement.Y;
	// Set the update flag and reduce the wait time by the time the player already waited
	ChatRoomMapViewUpdatePlayerFlag(ChatRoomMapViewMovement.TimeStart - ChatRoomMapViewMovement.TimeEnd);
	ChatRoomMapViewSetMapViewMovement(null);
	// After we moved, calculate the new perception masks
	MapManager.Map.updatePlayerPerception();
	// Get the tile and object we entered
	const newTile = MapManager.Map.getTile(Player.MapData.Pos.X, Player.MapData.Pos.Y);
	const newObject = MapManager.Map.getObject(Player.MapData.Pos.X, Player.MapData.Pos.Y);
	// If the current tile or object have OnEnter functions, execute them
	if(newTile && newTile.OnEnter) newTile.OnEnter();
	if(newObject && newObject.OnEnter) newObject.OnEnter();
}

/**
 * Checks if the player is leashed and if she should follow the leash holder
 * @returns {void} - Nothing
 */
function ChatRoomMapViewLeash() {
	if (ChatRoomLeashPlayer == null) return;
	const holder = ChatRoomCharacter.find(C => C.MemberNumber === ChatRoomLeashPlayer && !C.IsPlayer());
	if (holder?.MapData?.Pos) ChatRoomMapViewPullWithinLeashRange(holder.MapData.Pos);
}

/**
 * Pulls the player back within leash range of where her leash is held
 * @param {ChatRoomMapPos} anchor - Where the leash is held: its holder, or the tether point it's tied to
 * @returns {void} - Nothing
 */
function ChatRoomMapViewPullWithinLeashRange(anchor) {

	// Validates the data first
	if (Player.MapData?.Pos?.X == null || Player.MapData.Pos.Y == null) return;
	if (anchor.X == null || anchor.Y == null) return;

	// The X and Y variance tells us where to pull the character
	const varX = Player.MapData.Pos.X - anchor.X;
	const varY = Player.MapData.Pos.Y - anchor.Y;
	if (Math.max(Math.abs(varX), Math.abs(varY)) <= ChatRoomMapViewLeashRange) return;
	let targetX = Player.MapData.Pos.X;
	let targetY = Player.MapData.Pos.Y;
	if (varX > ChatRoomMapViewLeashRange) targetX = anchor.X + ChatRoomMapViewLeashRange;
	if (varX < -ChatRoomMapViewLeashRange) targetX = anchor.X - ChatRoomMapViewLeashRange;
	if (varY > ChatRoomMapViewLeashRange) targetY = anchor.Y + ChatRoomMapViewLeashRange;
	if (varY < -ChatRoomMapViewLeashRange) targetY = anchor.Y - ChatRoomMapViewLeashRange;

	// If the new target tile cannot be entered, we try another one nearby
	if (ChatRoomMapViewCanEnterTile(targetX, targetY) <= 0) {

		// Tries to bring the character one extra tile toward the anchor on the invert axis (X instead of Y or vice versa)
		const pullX = Math.abs(varX) > ChatRoomMapViewLeashRange && Math.abs(varX) > Math.abs(varY);
		const pullY = Math.abs(varY) > ChatRoomMapViewLeashRange && Math.abs(varX) < Math.abs(varY);
		if (pullX && varY > 0) targetY--;
		if (pullX && varY < 0) targetY++;
		if (pullY && varX > 0) targetX--;
		if (pullY && varX < 0) targetX++;

		// If we still cannot move there
		if (ChatRoomMapViewCanEnterTile(targetX, targetY) <= 0) {

			// Bring the character 1 tile near the anchor
			if (varX > 1) targetX = anchor.X + 1;
			if (varX < -1) targetX = anchor.X - 1;
			if (varY > 1) targetY = anchor.Y + 1;
			if (varY < -1) targetY = anchor.Y - 1;

			// If it still doesn't work, we give up
			if (ChatRoomMapViewCanEnterTile(targetX, targetY) <= 0) return;

		}

	}

	// Sends the movement packet
	Player.MapData.Pos.X = targetX;
	Player.MapData.Pos.Y = targetY;
	ChatRoomMapViewUpdatePlayerFlag();
}

/**
 * Checks if there's a tether point at a position of the current map
 * @param {ChatRoomMapPos} pos
 * @returns {boolean}
 */
function ChatRoomMapViewIsTetherPoint(pos) {
	if (!Player.MapData || !MapIsPosition(pos)) return false;
	return MapManager.Map.getObjectConfig(pos.X, pos.Y)?.Type === "Tether"
		&& MapManager.Map.isValidObjectConfig(MapCoordinatesToIndex(pos.X, pos.Y), "Tether");
}

/**
 * Checks if a character is within reach of a position
 * @param {Character} C
 * @param {ChatRoomMapPos} pos
 * @returns {boolean}
 */
function ChatRoomMapViewIsWithinReach(C, pos) {
	return C.MapData?.Pos != null && MapGetDistance(C.MapData.Pos, pos) <= ChatRoomMapViewInteractionRange;
}

/**
 * Checks if the player can tie a character's leash to a tether point; works on herself too
 * @param {Character} C
 * @param {ChatRoomMapPos} pos - The tether point
 * @returns {boolean}
 */
function ChatRoomMapViewCanTetherTie(C, pos) {
	if (C.MapData?.Tether || !Player.CanInteract()) return false;
	if (!C.IsPlayer() && (!ServerChatRoomGetAllowItem(Player, C) || C.OnlineSharedSettings?.AllowPlayerLeashing === false)) return false;
	return ChatRoomCanBeLeashedBy(Player.MemberNumber, C)
		&& ChatRoomMapViewIsTetherPoint(pos)
		&& ChatRoomMapViewIsWithinReach(Player, pos)
		&& ChatRoomMapViewIsWithinReach(C, pos);
}

/**
 * Checks if the player can untie a character's leash from its tether point:
 * her own leash if she could tie it herself or one she tied, within reach of the tether point, or anyone else's as a room admin
 * @param {Character} C
 * @returns {boolean}
 */
function ChatRoomMapViewCanTetherUntie(C) {
	const tether = C.MapData?.Tether;
	if (!tether || !Player.CanInteract()) return false;
	if (C.IsPlayer()) {
		if (!ChatRoomCanBeLeashedBy(Player.MemberNumber, Player)) return false;
	} else if (ChatRoomPlayerIsAdmin()) {
		return true;
	} else if (tether.MemberNumber !== Player.MemberNumber) {
		return false;
	}
	return ChatRoomMapViewIsWithinReach(Player, tether.Position);
}

/**
 * Shows the user menu of a tether point: anyone within reach ties leashes to it or unties them
 * @param {number} x
 * @param {number} y
 * @returns {void} - Nothing
 */
function ChatRoomMapViewShowTetherPointMenu(x, y) {
	const pos = { X: x, Y: y };
	if (!ChatRoomMapViewIsTetherPoint(pos)) return;

	/** @type {(label: string, onClick: () => void) => HTMLButtonElement} */
	const button = (label, onClick) => ElementCreate({
		tag: "button",
		classList: ["chat-room-map-view-dialog-button"],
		children: [label],
		eventListeners: {
			click: () => {
				onClick();
				ChatRoomMapViewHideDialogMenu();
			},
		},
	});
	const buttons = [];
	for (const C of [Player, ...ChatRoomCharacter.filter(c => !c.IsPlayer())]) {
		const tether = C.MapData?.Tether;
		const tiedHere = tether?.Position.X === x && tether.Position.Y === y;
		if (tiedHere && ChatRoomMapViewCanTetherUntie(C)) {
			const label = C.IsPlayer() ? TextGet("MapViewTetherUntieSelf") : TextGet("MapViewTetherUntieOther").replace("TargetCharacterName", CharacterNickname(C));
			buttons.push(button(label, () => ChatRoomMapViewSendTetherRequest(C, null)));
		} else if (ChatRoomMapViewCanTetherTie(C, pos)) {
			// Self-tie would slip with no keeper (other tyer/admin); hide the button instead
			if (C.IsPlayer() && !ChatRoomMapViewTetherHasKeeper({ MemberNumber: Player.MemberNumber, Position: pos })) continue;
			const label = C.IsPlayer() ? TextGet("MapViewTetherTieSelf") : TextGet("MapViewTetherTieOther").replace("TargetCharacterName", CharacterNickname(C));
			buttons.push(button(label, () => ChatRoomMapViewSendTetherRequest(C, { Position: pos, MemberNumber: Player.MemberNumber })));
		}
	}
	/** @type {HTMLElement[]} */
	const children = buttons.length > 0
		? [ElementCreate({ tag: "div", classList: ["chat-room-map-view-dialog-buttons"], children: buttons })]
		: [ElementCreate({ tag: "div", children: [TextGet("MapViewTetherNobody")] })];

	ChatRoomMapViewShowDialogMenu(TextGet("MapViewTetherPoint"), ElementCreate({
		tag: "div",
		classList: ["chat-room-map-view-dialog-tether-point"],
		children,
	}));
}

/**
 * Asks a character's client to tie her leash to a tether point, or to untie it
 * @param {OnlineCharacter} C - The character whose leash is tied or untied
 * @param {ChatRoomMapTether | null} tether - The tether, or `null` to untie the leash
 * @returns {void} - Nothing
 */
function ChatRoomMapViewSendTetherRequest(C, tether) {
	if (C.IsPlayer()) {
		ChatRoomMapViewAcceptTether(Player, tether);
		return;
	}
	const dictionary = new DictionaryBuilder().mapViewTether(tether).build();
	ServerSend("ChatRoomChat", { Content: "ChatRoomMapViewTether", Type: "Hidden", Dictionary: dictionary, Target: C.MemberNumber });
	ChatRoomMapViewTetherRequests.set(C.MemberNumber, { tie: !!tether, time: CommonTime() });
}

/**
 * Tells the room the player tied or untied a character's leash, once that character's map data shows it done.
 * Their client only changes it if they allow it, so a refused request never gets announced.
 * @param {OnlineCharacter} C - The character whose map data just changed
 * @returns {void} - Nothing
 */
function ChatRoomMapViewTetherAnnounce(C) {
	const request = ChatRoomMapViewTetherRequests.get(C.MemberNumber);
	if (!request) return;
	const tether = C.MapData?.Tether;
	const done = request.tie ? tether?.MemberNumber === Player.MemberNumber : !tether;
	if (!done) {
		// Their client never did it (refused, or the request got lost): stop waiting after a while
		if (CommonTime() - request.time > 10000) ChatRoomMapViewTetherRequests.delete(C.MemberNumber);
		return;
	}
	ChatRoomMapViewTetherRequests.delete(C.MemberNumber);
	const dictionary = new DictionaryBuilder().sourceCharacter(Player).destinationCharacter(C).build();
	ServerSend("ChatRoomChat", { Content: request.tie ? "MapViewTetherTie" : "MapViewTetherUntie", Type: "Action", Dictionary: dictionary });
}

/**
 * Ties the player's leash to a tether point, or unties it, from another character's hidden message
 * @param {OnlineCharacter} sender
 * @param {ServerChatRoomMessage} data
 * @returns {void} - Nothing
 */
function ChatRoomMapViewTetherHiddenMessage(sender, data) {
	const entry = data.Dictionary?.find(e => IsMapViewTetherEventDictionaryEntry(e));
	const senderNumber = sender.MemberNumber;
	if (!entry || !Player.MapData) return;
	if (entry.Tether) {
		if (Player.MapData.Tether || !MapIsPosition(entry.Tether.Position)) return;
		const position = { X: entry.Tether.Position.X, Y: entry.Tether.Position.Y };
		if (
			Player.OnlineSharedSettings.AllowPlayerLeashing !== false
			&& ServerChatRoomGetAllowItem(sender, Player)
			&& ChatRoomCanBeLeashedBy(senderNumber, Player)
			&& ChatRoomMapViewIsTetherPoint(position)
			&& ChatRoomMapViewIsWithinReach(sender, position)
			&& ChatRoomMapViewIsWithinReach(Player, position)
		) {
			ChatRoomMapViewAcceptTether(sender, { Position: position, MemberNumber: senderNumber });
		}
	} else if (Player.MapData.Tether && (Player.MapData.Tether.MemberNumber === senderNumber || ChatRoomCharacterIsAdmin(sender))) {
		ChatRoomMapViewAcceptTether(sender, null);
	}
}

/**
 * Ties the player's leash to a tether point, or unties it, as a character asked.
 * When it's her own doing she tells the room; when someone else did it, they tell it (see {@link ChatRoomMapViewTetherAnnounce}).
 * @param {Character} C - The character who ties or unties the leash
 * @param {ChatRoomMapTether | null} tether - The tether, or `null` to untie the leash
 * @returns {void} - Nothing
 */
function ChatRoomMapViewAcceptTether(C, tether) {
	if (C.IsPlayer()) {
		const dictionary = new DictionaryBuilder().sourceCharacter(Player).destinationCharacter(Player).build();
		ServerSend("ChatRoomChat", { Content: tether ? "MapViewTetherTie" : "MapViewTetherUntie", Type: "Action", Dictionary: dictionary });
	}
	ChatRoomMapViewSetTether(tether);
}

/**
 * Ties the player's leash to a tether point, or unties it, and tells the room with her map data.
 * A leash tied to a tether point isn't held by anyone.
 * @param {ChatRoomMapTether | null} tether - The tether, or `null` to untie the leash
 * @returns {void} - Nothing
 */
function ChatRoomMapViewSetTether(tether) {
	if (!Player.MapData) return;
	if (tether && ChatRoomLeashPlayer != null) {
		ServerSend("ChatRoomChat", { Content: "RemoveLeash", Type: "Hidden", Target: ChatRoomLeashPlayer });
		ChatRoomLeashPlayer = null;
	}
	if (tether) {
		Player.MapData.Tether = tether;
	} else {
		delete Player.MapData.Tether;
	}
	ServerSend("ChatRoomCharacterMapDataUpdate", Player.MapData);
	CharacterRefreshLeash(Player);
}

/**
 * Checks if the player's leash can still be tied where it is: the room still has a map,
 * the object is still a tether point and she can still be leashed by whoever tied it.
 * Works in any view: the map is read again from the room data when the map view isn't showing it.
 * @param {ChatRoomMapTether} tether
 * @returns {boolean}
 */
function ChatRoomMapViewTetherIsValid(tether) {
	const mapType = ChatRoomData?.MapData?.Type;
	if (mapType !== "Always" && mapType !== "Hybrid") return false;
	if (!ChatRoomMapViewIsActive()) MapManager.OnMapDataUpdated();
	return ChatRoomMapViewIsTetherPoint(tether.Position) && ChatRoomCanBeLeashedBy(tether.MemberNumber, Player);
}

/**
 * Checks if someone who could untie the player's leash is in the room with her: whoever tied it or a room admin.
 * Like a locked room, a tether point doesn't hold anyone with nobody around to let her go.
 * @param {ChatRoomMapTether} tether
 * @returns {boolean}
 */
function ChatRoomMapViewTetherHasKeeper(tether) {
	return ChatRoomCharacter.some(C => !C.IsPlayer() && (C.MemberNumber === tether.MemberNumber || ChatRoomCharacterIsAdmin(C)));
}

/**
 * Checks if the player's leash is tied to a tether point that holds her: it's still valid and someone who could untie it is in the room
 * @returns {boolean}
 */
function ChatRoomMapViewTetherHolds() {
	const tether = Player.MapData?.Tether;
	return !!tether && ChatRoomMapViewTetherIsValid(tether) && ChatRoomMapViewTetherHasKeeper(tether);
}

/**
 * Unties the player's leash from a tether point that doesn't hold her anymore,
 * telling the room when it slips off because nobody who could untie it is left
 * @returns {void} - Nothing
 */
function ChatRoomMapViewTetherRelease() {
	const tether = Player.MapData?.Tether;
	if (!tether) return;
	if (ChatRoomMapViewTetherIsValid(tether)) {
		const dictionary = new DictionaryBuilder().sourceCharacter(Player).build();
		ServerSend("ChatRoomChat", { Content: "MapViewTetherSlip", Type: "Action", Dictionary: dictionary });
	}
	ChatRoomMapViewSetTether(null);
}

/**
 * Keeps the player within leash range of the tether point her leash is tied to,
 * and unties it when the tether point doesn't hold her anymore
 * @returns {void} - Nothing
 */
function ChatRoomMapViewTether() {
	const tether = Player.MapData?.Tether;
	if (!tether) return;
	if (!ChatRoomMapViewTetherHolds()) {
		ChatRoomMapViewTetherRelease();
		return;
	}
	ChatRoomMapViewPullWithinLeashRange(tether.Position);
}

/**
 * Returns the screen-space collar/neck point for map tethers using the worn ItemNeck draw origin
 * (same placement math as DrawCharacter in chat rooms).
 * @param {Character} C
 * @param {number} drawX
 * @param {number} drawY
 * @param {number} zoom
 * @returns {[number, number] | null}
 */
function ChatRoomMapViewGetTetherNeckPoint(C, drawX, drawY, zoom) {
	const heightRatio = C.HeightRatio || 1;
	// Prefer the ItemNeck zone center (game-defined collar hit box) over sprite top-left guesses
	const neckZone = AssetGroupGet(C.AssetFamily, "ItemNeck")?.Zone?.[0];
	if (neckZone) {
		const [left, top, width, height] = DialogGetCharacterZone(C, neckZone, drawX, drawY, zoom, heightRatio);
		return [left + width / 2, top + height * 0.45];
	}

	const item = InventoryGet(C, "ItemNeck");
	const asset = item?.Asset ?? AssetGroupGet(C.AssetFamily, "ItemNeck")?.Asset?.[0];
	const layer = asset?.Layer?.[0];
	if (!asset || !layer) return null;

	const { X, Y } = CommonDrawComputeDrawingCoordinates(C, asset, layer, "ItemNeck", item?.Property);
	const xOffset = CharacterAppearanceXOffset(C, heightRatio);
	const yOffset = CharacterAppearanceYOffset(C, heightRatio);
	// Chat-room DrawCharacter always uses YCutOff, DestY = 0
	const yStart = CanvasUpperOverflow - yOffset / heightRatio;
	const scale = heightRatio * zoom;
	return [
		drawX + xOffset * zoom + (X + 65) * scale,
		drawY + (Y + 70 - yStart) * scale,
	];
}

/**
 * Draws the leashes tied to tether points, from the characters to the tether points
 * @param {(pos: ChatRoomMapPos) => [x: number, y: number]} toScreen - Gets the screen position of a tile's top left corner
 * @param {number} tileWidth
 * @param {number} tileHeight
 * @returns {void} - Nothing
 */
function ChatRoomMapViewDrawTethers(toScreen, tileWidth, tileHeight) {
	MainCanvas.save();
	MainCanvas.lineWidth = Math.max(1, tileWidth * 0.012);
	MainCanvas.lineCap = "round";
	MainCanvas.lineJoin = "round";
	const maxLen = ChatRoomMapViewLeashRange * tileWidth;
	for (const C of ChatRoomCharacter) {
		const pos = C.MapData?.Pos;
		const tether = C.MapData?.Tether;
		if (!pos || !tether || !ChatRoomMapViewCharacterIsVisible(C)) continue;
		const leashItem = C.Appearance.find(i => InventoryItemHasEffect(i, "Leash", true));
		const leashColor = Array.isArray(leashItem?.Color) ? leashItem.Color[0] : leashItem?.Color ?? leashItem?.Asset.DefaultColor?.[0];
		MainCanvas.strokeStyle = (typeof leashColor === "string" && leashColor.startsWith("#")) ? leashColor : "#563724";
		const [charX, charY] = toScreen(pos);
		const [pointX, pointY] = toScreen(tether.Position);
		const characterZoom = tileHeight * 1.8 / 1000;
		const characterDrawX = charX + (tileWidth * 0.05);
		const characterDrawY = charY - (tileHeight * 0.85);
		const neckPoint = ChatRoomMapViewGetTetherNeckPoint(C, characterDrawX, characterDrawY, characterZoom);
		const neckX = neckPoint?.[0] ?? (charX + tileWidth / 2);
		const neckY = neckPoint?.[1] ?? (charY - tileHeight * 0.28);
		const ringX = pointX + tileWidth / 2;
		const ringY = pointY - tileHeight * 0.1;
		const dist = Math.hypot(ringX - neckX, ringY - neckY);
		const slack = Math.max(0, maxLen - dist);
		const floorY = charY + tileHeight * 0.95;
		const side = ringX === neckX ? 1 : Math.sign(ringX - neckX);
		const tetherAbove = ringY < neckY;
		const faceClear = tileWidth * 0.28;
		const horiz = Math.abs(ringX - neckX);
		const southOverhead = tetherAbove && horiz < tileWidth * 0.95;
		MainCanvas.beginPath();
		MainCanvas.moveTo(neckX, neckY);
		if (southOverhead) {
			// South/overhead: more direct line; character is redrawn above so the leash sits behind them
			const hangX = (neckX + ringX) / 2;
			const hangY = Math.max(neckY, ringY) + slack * 0.35 + tileHeight * 0.04;
			MainCanvas.quadraticCurveTo(hangX, hangY, ringX, ringY);
		} else {
			// Other directions: slack hang toward the floor
			const hangX = (neckX + ringX) / 2 + side * faceClear * 0.25;
			const hangY = Math.min(floorY, Math.max(neckY, ringY) + slack * 1.05 + tileHeight * 0.04);
			const c1x = neckX + (hangX - neckX) * 0.45;
			const c1y = neckY + (hangY - neckY) * 0.4;
			const c2x = hangX + (ringX - hangX) * 0.35;
			const c2y = hangY + (ringY - hangY) * 0.25;
			MainCanvas.bezierCurveTo(c1x, c1y, c2x, c2y, ringX, ringY);
		}
		MainCanvas.stroke();
		if (southOverhead) {
			DrawCharacter(C, characterDrawX, characterDrawY, characterZoom, {
				drawName: false,
				drawStatusBubble: false,
				drawArousalMeter: false,
				drawOverlay: false,
			});
		}
	}
	MainCanvas.restore();
}

/**
 * Draws the map and characters of the chat room map on the left side of the screen
 * @returns {void} - Nothing
 */
function ChatRoomMapViewDraw() {
	ChatRoomMapViewDrawGrid(0, 0, ChatRoomMapViewSplitPosition, 1000);
}

/**
 * Draws the buttons of the chat room map
 * @returns {void} - Nothing
 */
function ChatRoomMapViewDrawUi() {}

/**
 * Change the key of charachter - sender
 * @param {Character} target
 * @param {("gold" | "silver" | "bronze")[]} keys
 * @param {boolean} give
 */
function ChatRoomMapViewChangeKey(target, keys, give) {
	if (!ChatRoomPlayerIsAdmin()) return;

	const dictionary = new DictionaryBuilder().mapViewChangeKey(keys, give).build();
	ServerSend("ChatRoomChat", { Content: "ChatRoomMapViewChangeKey", Type: "Hidden", Dictionary: dictionary, Target: target?.MemberNumber });
}

/**
 * Change a key from a character from a hidden message - reciver
 * @param {OnlineCharacter} sender
 * @param {ServerChatRoomMessage} data
 */
function ChatRoomMapViewChangeKeyHiddenMessage(sender, data) {
	if (!ChatRoomCharacterIsAdmin(sender) || !Player.MapData) return;
	const playerData = Player.MapData;

	data.Dictionary?.map((entry) => {
		if (!IsMapViewChangeKeyEventDictionaryEntry(entry)) return;
		const HasKey = `HasKey${entry.Key.charAt(0).toUpperCase() + entry.Key.slice(1)}`;
		playerData.PrivateState[HasKey] = entry.Bool;
	});
}

/**
 * Teleport a character to a specific tile
 * @param {Character} target
 * @param {ChatRoomMapPos} position
 */
function ChatRoomMapViewTeleport(target, position) {
	if (!ChatRoomPlayerIsAdmin()) return;
	if (Player.MemberNumber === target.MemberNumber) Player.Position = position;

	const dictionary = new DictionaryBuilder().mapViewTeleport(position).build();
	ServerSend("ChatRoomChat", { Content: "ChatRoomMapViewTeleport", Type: "Hidden", Dictionary: dictionary, Target: target?.MemberNumber });
}

/**
 * Teleport a character to a specific tile from a hidden message
 * @param {OnlineCharacter} sender
 * @param {ServerChatRoomMessage} data
 */
function ChatRoomMapViewTeleportHiddenMessage(sender, data) {
	if (!ChatRoomCharacterIsAdmin(sender)) return;
	const entry = data.Dictionary?.find(e => IsMapViewTeleportEventDictionaryEntry(e));
	if (entry) {
		ChatRoomMapViewSetMapViewMovement(null);
		Player.Position = entry.Position;
	}
}

/**
 * Check if a tile on the map can be entered by a player, and return the number of milliseconds required to reach it
 * @param {number} X - The X position on the map
 * @param {number} Y - The Y position on the map
 * @returns {number} - The number of milliseconds
 */
function ChatRoomMapViewCanEnterTile(X, Y) {

	// Out of map bound or walls cannot enter, super powers skip everything
	if ((X < 0) || (Y < 0) || (X >= ChatRoomMapViewWidth) || (Y >= ChatRoomMapViewHeight)) return 0;
	if (ChatRoomMapViewHasSuperPowers()) {
		if (CommonTime() - ChatRoomMapViewStartOfKeyPress < 300) return ChatRoomMapViewBaseMovementSpeed;
		return ChatRoomMapViewBaseMovementSpeed / 10;
	}

	// Enclosed or suspended players cannot change tiles
	if (Player.IsEnclose() || Player.IsSuspended() || Player.IsMounted()) return 0;

	// The MapImmobile effect prevents players from moving
	if (Player.HasEffect("MapImmobile")) return 0;

	// Cannot enter a tile occupied by another player, unless that tile can be shared (around teleport pads)
	if (!ChatRoomMapViewTileIsShared(X, Y) && ChatRoomCharacter.some(c => !c.IsPlayer() && c.MapData?.Pos.X === X && c.MapData?.Pos.Y === Y)) return 0;

	if (ChatRoomMapViewPositionIsBlocked(X, Y)) return 0;

	// Base movement speed first, water tiles are slower
	let Speed = ChatRoomMapViewBaseMovementSpeed;

	const Tile = MapManager.Map.getTile(X, Y);
	// Slowed down if not under the MapSwim effect
	if (Tile?.Type === "Water" && Tile?.Style !== "Lava" && !Player.HasEffect("MapSwim"))
		Speed = Speed * 2.5;

	// The hogtied/bound/slow/plugged modificator
	if (Player.Pose?.includes("Hogtied")) Speed = Speed * 12;
	else if (!Player.CanWalk()) Speed = Speed * 6;
	else if (Player.GetSlowLevel() > 0) Speed = Speed * Player.GetSlowLevel() * 2;
	else if (!Player.CanKneel()) Speed = Speed * 1.5;
	else if (Player.IsPlugged()) Speed = Speed * 1.2;

	// Returns the final calculated speed
	return Speed;

}

/**
 * Moves the player
 * @param {ChatRoomMapDirection} D - The direction being travelled (North, South, East, West)
 * @param {boolean} Force - Force the movement
 * @returns {void} - Nothing
 */
function ChatRoomMapViewMove(D, Force = false) {

	// Nothing to do if that current move is in progress
	if ((Player.MapData == null) || (Player.MapData.Pos.X == null) || (Player.MapData.Pos.Y == null)) return;
	if ((ChatRoomMapViewMovement != null) && (ChatRoomMapViewMovement.Direction === D)) return;

	// Gets the new position
	let X = Player.MapData.Pos.X + ((D == "West") ? -1 : 0) + ((D == "East") ? 1 : 0);
	let Y = Player.MapData.Pos.Y + ((D == "North") ? -1 : 0) + ((D == "South") ? 1 : 0);
	let Time = ChatRoomMapViewCanEnterTile(X, Y);

	// If we can enter the tile
	if (Time > 0) {
		ChatRoomMapViewSetMapViewMovement({
			X: X,
			Y: Y,
			Direction: D,
			TimeStart: CommonTime(),
			TimeEnd: CommonTime() + (Force ? 0 : Time)
		});
	}
}

/**
 * Sets the map view movement
 * @param {ChatRoomMapMovement | null} movement
 */
function ChatRoomMapViewSetMapViewMovement(movement) {
	ChatRoomMapViewMovement = movement;
	ChatRoomMapViewUpdateMovementButtons();
}

/**
 * Undoes the changes made to the map, from the latest backup in the stack
 * @returns {void} - Nothing
 */
function ChatRoomMapViewUndo() {
	if (!ChatRoomData?.MapData) return;
	if (ChatRoomMapViewEditMode === "ObjectSettings" && ChatRoomMapViewColorTool !== "Paste") ChatRoomMapViewHideDialogMenu();
	MapManager.Map.undo();
	MapManager.Map.updatePlayerPerception();
}

/**
 * Handles keyboard keys in the chat room map screen
 * @type {KeyboardEventListener}
 */
function ChatRoomMapViewKeyDown(event) {

	// Nothing to do if a character dialog is open
	if (CurrentCharacter != null) return false;
	if (document.activeElement && (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName) ||
		document.activeElement === ElementWrap("InputChat")
		|| document.activeElement === ElementWrap("chat-room-map-view-panel-editor-search-input"))) return false;

	if (event.key === "Escape" && ChatRoomMapViewEditMode === "ObjectSettings" && ChatRoomMapViewColorTool === "Paste") {
		ChatRoomMapViewStopColorPaste();
		return true;
	}

	const move = CommonKeyMove(event);
	if (!move) return false;

	const isDirectional = ["North", "South", "West", "East"].includes(move);
	const noKeyPressed = !Object.values(ChatRoomMapViewKeysPressed).some(Boolean);

	if (noKeyPressed && isDirectional) {
		ChatRoomMapViewStartOfKeyPress = CommonTime();
	}

	ChatRoomMapViewKeysPressed = {
		North: move === "North",
		South: move === "South",
		West: move === "West",
		East: move === "East",
	};
	return true;
}

/**
 * Handles keyboard up keys in the chat room map screen
 * @type {KeyboardEventListener}
 */
function ChatRoomMapViewKeyUp(event) {
	switch (CommonKeyMove(event, true, false)) {
		case "North":
			ChatRoomMapViewKeysPressed.North = false;
			return true;
		case "West":
			ChatRoomMapViewKeysPressed.West = false;
			return true;
		case "South":
			ChatRoomMapViewKeysPressed.South = false;
			return true;
		case "East":
			ChatRoomMapViewKeysPressed.East = false;
			return true;
		default:
			return false;
	}
}

/**
 * Handles clicks the chatroom screen view.
 * @returns {void} - Nothing.
 */
function ChatRoomMapViewClick() {

	// Out of chatroom, exit right away
	if ((CurrentScreen != "ChatRoom") || !ChatRoomMapViewIsActive()) return;

	if (ChatRoomMapViewTeleportPadPicking && ChatRoomMapViewTeleportPadIndex != null) {
		const tile = ChatRoomMapViewPixelToTileCoordinates(MouseX, MouseY);
		if (tile) {
			ChatRoomMapViewTeleportPadPick(tile);
			return;
		}
	}

	// Taps don't hover first, so the name tags are checked on click too
	const nameTag = ChatRoomMapViewNameTags.find(tag => MouseIn(...tag.rect));
	if (nameTag) {
		ChatRoomMapViewHoveredCharacter = { C: nameTag.C, X: nameTag.charX, Y: nameTag.charY, Zoom: nameTag.zoom, nameTag: true };
		ChatRoomMapViewFocusedCharacter = /** @type {never} */ (nameTag.C);
		ChatRoomMapViewFocusedCharacterX = /** @type {never} */ (nameTag.charX);
		ChatRoomMapViewFocusedCharacterY = /** @type {never} */ (nameTag.charY);
	}

	// When clicking on a character
	if ((MouseX <= ChatRoomMapViewSplitPosition) && (ChatRoomMapViewHoveredCharacter != null) && (ChatRoomMapViewEditMode != "Tile") && (ChatRoomMapViewEditMode != "Object") && (ChatRoomMapViewEditMode != "ObjectSettings") && !ChatRoomMapViewEditStarted) {

		// Grab the X, Y and zoom we calculated while drawing
		const { C, X: CharX, Y: CharY, Zoom } = ChatRoomMapViewHoveredCharacter;
		// Checks if the arousal meter is showing
		let MeterShow = C.IsPlayer();
		if (!C.IsPlayer() && Player.ArousalSettings.ShowOtherMeter) {
			if (C.ArousalSettings.Visible === "Access") {
				MeterShow = C.AllowItem;
			} else if (C.ArousalSettings.Visible === "All") {
				MeterShow = true;
			}
		}

		// If we clicked on the thermometer, we zoom/unzoom it
		if (MeterShow) {
			// Zoom or unzoom
			if (MouseIn(CharX + 60 * Zoom, CharY + 400 * Zoom, 80 * Zoom, 100 * Zoom) && !C.ArousalZoom) { C.ArousalZoom = true; return; }
			if (MouseIn(CharX + 50 * Zoom, CharY + 615 * Zoom, 100 * Zoom, 85 * Zoom) && C.ArousalZoom) { C.ArousalZoom = false; return; }

			// If the player can manually control her arousal, we set the progress manual and change the facial expression, it can trigger an orgasm at 100%
			if (C.IsPlayer() && MouseIn(CharX + 50 * Zoom, CharY + 200 * Zoom, 100 * Zoom, 500 * Zoom) && C.ArousalZoom) {
				if (PreferenceArousalAtLeast(Player, "Manual") && !PreferenceArousalAtLeast(Player, "Automatic")) {
					const Arousal = Math.round((CharY + 625 * Zoom - MouseY) / (4 * Zoom));
					ActivitySetArousal(Player, Arousal);
					ActivityExpression(Player, Player.ArousalSettings.Progress);
					if (Player.ArousalSettings.Progress == 100) ActivityOrgasmPrepare(Player);
				}
				return;
			}

			// Don't do anything if the thermometer is clicked without access to it
			if (MouseIn(CharX + 50 * Zoom, CharY + 200 * Zoom, 100 * Zoom, 415 * Zoom) && C.ArousalZoom) return;

		}

		// Focuses on the character
		ChatRoomFocusCharacter(C);

	}

	const pos = ChatRoomMapViewPixelToTileCoordinates(MouseX, MouseY);
	if (!pos) {
		ChatRoomMapViewSetSelectedTile(undefined);
		return;
	}

	if (ChatRoomMapViewEditMode === "ObjectSettings") {
		if (!ChatRoomPlayerIsAdmin()) return;
		if (ChatRoomMapViewColorTool === "Paste") {
			ChatRoomMapViewPasteColorFormat(pos.X, pos.Y);
		} else {
			ChatRoomMapViewSetSelectedTile(pos);
		}
		return;
	}

	// If we are in edit mode, we can change the tile or object
	ChatRoomMapViewSetSelectedTile(pos);
}

/**
 * @param {{ X: number, Y: number} | undefined} pos
 */
function ChatRoomMapViewSetSelectedTile(pos) {
	ChatRoomMapViewHideDialogMenu();
	if (!pos) return;
	const objectId = MapManager.Map.getObjectId(pos.X, pos.Y);
	if (objectId) {
		const object = MapGetDoodad("Object", objectId);
		object?.OnClick?.(pos.X, pos.Y);
		const editing = ChatRoomMapViewEditMode === "ObjectSettings" && ChatRoomPlayerIsAdmin();
		if (editing && object && MapCanCustomizeObject(object)) ChatRoomMapViewShowObjectSettings(pos, objectId);
	}
}



/**
 * Handles right-clicks in the chatroom map view.
 * @param {PointerEvent} event
 */
function ChatRoomMapViewRightClick(event) {
	if (OnlineGameClick()) return;

	// A long press hasn't hovered anything, so check the name tags too
	const character = ChatRoomMapViewNameTags.find(tag => MouseIn(...tag.rect))?.C ?? ChatRoomMapViewHoveredCharacter?.C;
	if ((MouseX <= ChatRoomMapViewSplitPosition) && character && (ChatRoomMapViewEditMode !== "Tile") && (ChatRoomMapViewEditMode !== "Object") && (ChatRoomMapViewEditMode !== "ObjectSettings") && !ChatRoomMapViewEditStarted) {
		ContextualMenu.show("character", { character }, { event });
	}
}


/**
 * Builds the rotation, size, color and decal controls for an object on a tile
 * @param {ChatRoomMapPos} pos
 * @param {ChatRoomMapObject} object
 * @returns {HTMLElement | null}
 */
function ChatRoomMapViewCreateObjectSettingsControls(pos, object) {
	const settings = MapManager.Map.getObjectSettings(pos.X, pos.Y);
	let changing = false;
	/**
	 * @param {"Rotation" | "Size"} key
	 * @param {number} min
	 * @param {number} max
	 * @param {number} neutral
	 */
	const slider = (key, min, max, neutral) => /** @type {HTMLInputElement} */ (ElementCreate({
		tag: "input",
		attributes: { type: "range", min, max, value: settings?.[key] ?? neutral },
		eventListeners: {
			input: (event) => {
				// One drag of the slider is one undo step
				MapManager.Map.setObjectSettings(pos.X, pos.Y, { [key]: /** @type {HTMLInputElement} */ (event.target).valueAsNumber }, !changing);
				changing = true;
			},
			change: () => {
				changing = false;
				MapManager.Map.updateGlobalMapData();
			},
		},
	}));
	/** @type {(key: "Rotation" | "Size", input: HTMLInputElement) => HTMLElement} */
	const row = (key, input) => ElementCreate({
		tag: "label",
		classList: ["chat-room-map-view-dialog-control"],
		children: [{ tag: "span", children: [TextGet(`ObjectSettings${key}`)] }, input],
	});
	const rotation = slider("Rotation", 0, 359, 0);
	const size = slider("Size", 50, 200, MapObjectDefaultSize);
	const transform = MapCanTransformObject(object) ? [
		row("Rotation", rotation),
		row("Size", size),
		ElementCreate({
			tag: "div",
			classList: ["chat-room-map-view-dialog-color-buttons"],
			children: [
				ChatRoomMapViewCreateColorButton(TextGet("ObjectSettingsReset"), () => {
					const current = MapManager.Map.getObjectSettings(pos.X, pos.Y);
					if (!current?.Rotation && !current?.Size) return;
					MapManager.Map.setObjectSettings(pos.X, pos.Y, { Rotation: 0, Size: MapObjectDefaultSize });
					rotation.valueAsNumber = 0;
					size.valueAsNumber = MapObjectDefaultSize;
					MapManager.Map.updateGlobalMapData();
				}),
			],
		}),
	] : [];
	const controls = ElementCreate({
		tag: "div",
		classList: ["chat-room-map-view-dialog-controls"],
		children: [
			...transform,
			...MapGetColorableLayers(object).length ? [ChatRoomMapViewCreateObjectColors(pos, object)] : [],
			...object.DecalArea ? [ChatRoomMapViewCreateDecalPicker(pos, object)] : [],
		],
	});
	return controls.childElementCount ? controls : null;
}

/**
 * Shows admins the sliders turning and sizing the object placed on a tile, its colors if it has color layers, its decal if it can take one, and the tether toggle when the object can be a tether point
 * @param {ChatRoomMapPos} pos
 * @param {number} objectId
 * @returns {void}
 */
function ChatRoomMapViewShowObjectSettings(pos, objectId) {
	const object = MapGetDoodad("Object", objectId);
	if (!object) return;
	/** @type {HTMLElement[]} */
	const children = [];
	if (object.CanBeTetherPoint) {
		const isTetherPoint = ChatRoomMapViewIsTetherPoint(pos);
		children.push(ElementCheckbox.CreateLabelled(
			null,
			TextGet("MapViewTetherPointToggle"),
			function() {
				MapManager.Map.setObjectConfig(pos.X, pos.Y, this.checked ? { Type: "Tether" } : undefined);
				MapManager.Map.updateGlobalMapData();
				ChatRoomMapViewShowObjectSettings(pos, objectId);
			},
			{ checked: isTetherPoint },
		));
	}
	const controls = ChatRoomMapViewCreateObjectSettingsControls(pos, object);
	if (controls) children.push(controls);
	if (!children.length) return;
	ChatRoomMapViewShowDialogMenu(ChatRoomMapViewGetObjectDisplayName(object), ElementCreate({
		tag: "div",
		classList: ["chat-room-map-view-dialog-tether-point"],
		children,
	}));
}

/**
 * Mouse down event is used to draw on screen and handle the tiles buttons
 * @type {MouseEventListener}
 */
function ChatRoomMapViewMouseDown(event) {

	if ((CurrentScreen != "ChatRoom") || !ChatRoomMapViewIsActive() || ChatRoomMapViewTeleportPadPicking) return;

	const mapMouseIn = ChatRoomMapViewEditMode !== ""
		&& MouseIn(0, 0, ChatRoomMapViewSplitPosition, 1000)
		&& !MouseIn(10, 10, 60, 60) && !MouseIn(10, 80, 60, 60);
	if (mapMouseIn) MapManager.Map.startUndoStroke();

	// In tile edit mode
	if ((ChatRoomMapViewEditMode == "Tile") && mapMouseIn) {
		// Enter the drawing mode
		ChatRoomMapViewEditStarted = true;
		ChatRoomMapViewMouseMove(event);
		return;

	// In object edit mode
	} else if ((ChatRoomMapViewEditMode == "Object") && mapMouseIn) {
		// Enter the drawing mode
		ChatRoomMapViewEditStarted = true;
		ChatRoomMapViewMouseMove(event);
		return;

	} else if ((ChatRoomMapViewEditMode === "Effect") && mapMouseIn) {
		// If we aren't clicking a button, we are painting the map!
		ChatRoomMapViewEditStarted = true;
		ChatRoomMapViewMouseMove(event);
		return;

	// A tool that accepts this palette can paint here, including from a category screen
	} else if (ChatRoomMapViewGetActiveTool()?.canPaint() && mapMouseIn) {
		ChatRoomMapViewEditStarted = true;
		ChatRoomMapViewMouseMove(event);
		return;
	}

}

/**
 *
 * @param {ServerChatRoomData | null} data
 * @returns {data is ServerChatRoomData & { MapData: { Objects: string, Tiles: string }}}
 */
function validMapData(data) {
	return !!data && !!data.MapData && !!data.MapData.Objects && !!data.MapData.Tiles;
}

/**
 * Convert a pixel coordinate into a tile
 * @param {number} pixelX
 * @param {number} pixelY
 * @returns {{ X: number, Y: number } | null}
 */
function ChatRoomMapViewPixelToTileCoordinates(pixelX, pixelY) {
	const [Left, Top, Width, Height] = [0, 0, ChatRoomMapViewSplitPosition, 1000]; // From ChatRoomMapViewDrawGrid
	const TileSize = Height / ((ChatRoomMapViewPerceptionRange * 2) + 1);
	const GridLeft = Left + (Width - TileSize) / 2;
	const GridTop = Top + (Height - TileSize) / 2;
	const { X: PlayerX = 0, Y: PlayerY = 0 } = Player.MapData?.Pos ?? {};

	const ScreenX = pixelX - GridLeft;
	const ScreenY = pixelY - GridTop;
	// Match ChatRoomMapViewDrawGrid: draws tiles up to (PerceptionRange + 1) tiles above/left of player
	const minScreen = -(ChatRoomMapViewPerceptionRange + 1) * TileSize;
	if (ScreenX < minScreen || ScreenX >= Width || ScreenY < minScreen || ScreenY >= Height) return null;

	const X = Math.floor(ScreenX / TileSize) + PlayerX;
	const Y = Math.floor(ScreenY / TileSize) + PlayerY;

	return { X, Y };
}

/**
 * Mouse move event is used to draw on screen
 * @type {MouseEventListener}
 */
function ChatRoomMapViewMouseMove(event) {

	// Only in edit mode
	if ((CurrentScreen != "ChatRoom") || !ChatRoomMapViewIsActive() || !validMapData(ChatRoomData)) return;
	if (!ChatRoomMapViewEditStarted) return;

	const pos = ChatRoomMapViewPixelToTileCoordinates(MouseX, MouseY);
	if (!pos) return;

	const tool = ChatRoomMapViewGetActiveTool();
	if (!tool || !tool.canPaint()) return;
	tool.paint(pos.X, pos.Y, ChatRoomMapViewEditRange - 1, event);

	// Encode the changed map and write it to the global ChatRoomData.MapData.
	// This is somewhat inefficient since we don't have to actually encode the string
	// before we need to send it to the server, but it would suffice for now.
	// See ChatRoomMapManager.Map.updateGlobalMapData documentation for more details.
	MapManager.Map.updateGlobalMapData();
}

/**
 * The tool currently painting, if one is selected.
 * @returns {ChatRoomMapViewTool | null}
 */
function ChatRoomMapViewGetActiveTool() {
	if (ChatRoomMapViewActiveTool === "") return null;
	return ChatRoomMapViewTools[ChatRoomMapViewActiveTool];
}

/**
 * Selects the paint tool and updates its button, if that button is on screen.
 * @param {ChatRoomMapViewToolName | ""} tool
 */
function ChatRoomMapViewSetActiveTool(tool) {
	ChatRoomMapViewActiveTool = tool;
	ElementWrap("chat-room-map-view-eraser")?.setAttribute("aria-checked", tool === "Eraser" ? "true" : "false");
}

/**
 * The map editing tools.
 * @satisfies {Record<string, ChatRoomMapViewTool>}
 */
const ChatRoomMapViewTools = {
	Brush: {
		selectionColor: "cyan",
		canPaint: () => {
			const mode = ChatRoomMapViewEditMode;
			return (mode === "Tile" || mode === "Object" || mode === "Effect") && ChatRoomMapViewEditObject != null;
		},
		paint: (x, y, range, _event) => {
			switch (ChatRoomMapViewEditMode) {
				case "Tile":
					MapManager.Map.setTile(x, y, /** @type {ChatRoomMapTile} */ (ChatRoomMapViewEditObject), range);
					break;
				case "Object":
					MapManager.Map.setObject(x, y, /** @type {ChatRoomMapObject} */ (ChatRoomMapViewEditObject), range);
					break;
				case "Effect": {
					const effect = /** @type {ChatRoomMapEffect} */ (ChatRoomMapViewEditObject);
					if (effect == null || effect.ID === ChatRoomMapViewEffectStartID) {
						MapManager.Map.setEffects(x, y, [], range);
					} else {
						MapManager.Map.setEffects(x, y, [effect], range);
					}
					break;
				}
			}
		},
	},
	// Ignores the selected doodad. Alt while erasing objects paints EmptySpace/Impassable.
	Eraser: {
		selectionColor: "red",
		canPaint: () => ChatRoomMapViewEditMode !== "",
		paint: (x, y, range, event) => {
			switch (ChatRoomMapViewEditMode) {
				case "Tile":
				case "TileType":
					MapManager.Map.setTile(x, y, MapDataGetTile(ChatRoomMapViewObjectStartID), range);
					break;
				case "Object":
				case "ObjectType":
					MapManager.Map.setObject(x, y, MapDataGetObject(event.altKey ? 101 : ChatRoomMapViewObjectStartID), range);
					break;
				case "Effect":
					MapManager.Map.setEffects(x, y, [], range);
					break;
			}
		},
	},
};

/**
 * Mouse up event is used to stop drawing
 * @type {MouseEventListener}
 */
function ChatRoomMapViewMouseUp() {
	if ((CurrentScreen != "ChatRoom") || !ChatRoomMapViewIsActive()) return;
	ChatRoomMapViewEditStarted = false;
	MapManager.Map.endUndoStroke();
}

/**
 * Mouse wheel event is used to zoom the map
 * @type {MouseWheelEventListener}
 */
function ChatRoomMapViewMouseWheel(Event) {
	if ((CurrentScreen != "ChatRoom") || !ChatRoomMapViewIsActive()) return;
	if ((MouseX <= ChatRoomMapViewSplitPosition) && (Event.deltaY < 0) && (ChatRoomMapViewPerceptionRange > ChatRoomMapViewPerceptionRangeMin)) ChatRoomMapViewPerceptionRange--;
	if ((MouseX <= ChatRoomMapViewSplitPosition) && (Event.deltaY > 0) && (ChatRoomMapViewPerceptionRange < ChatRoomMapViewPerceptionRangeMax)) ChatRoomMapViewPerceptionRange++;
}

/**
 * Copies the current map in the clipboard.  Called from the chat field command "mapcopy"
 * @returns {void} - Nothing
 */
function ChatRoomMapViewCopy() {
	// Make sure there's a valid map to copy first
	if (ChatRoomData?.MapData?.Type == null || ChatRoomData?.MapData?.Type === "Never") {
		ChatRoomSendLocal(TextGet("MapCopyError"));
		return;
	}

	const mapString = MapManager.Map.exportString();
	if (mapString === undefined) {
		ChatRoomSendLocal(TextGet("MapCopyError"));
		return;
	}

	CommonClipboardWrite(mapString, (res) => {
		if (res.err()) {
			ToastManager.error(res.errorAsDOM(TextGet("MapCopyError")));
		} else {
			ToastManager.success(TextGet("MapCopyDone"));
		}
	});
}

/**
 * Pastes the current map Param data to load it.  Called from the chat field command "mappaste"
 * @param {string} Param - The parameter that comes with the command
 * @returns {void} - Nothing
 */
function ChatRoomMapViewPaste(Param) {
	// Validates the data first
	if (typeof Param !== "string" || Param.length === 0) {
		ToastManager.error(TextGet("MapPasteError"));
		return;
	}

	// Only admins can paste/edit the map
	if (!ChatRoomPlayerIsAdmin()) {
		ToastManager.error(TextGet("MapPasteAdmin"));
		return;
	}

	if (!MapManager.Map.importString(Param)) {
		ToastManager.error(TextGet("MapPasteError"));
		return;
	}

	ToastManager.info(TextGet("MapPasteDone"));
}

/**
 * Converts the color in R [0; 255], G [0; 255], B [0; 255], A [0.0; 1.0] format
 * to an HTML color function.
 * @param {[number, number, number, number]} rgba
 * @returns {string}
 */
function RgbaArrayToHTMLColor(rgba) {
	return `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${rgba[3]})`;
}
