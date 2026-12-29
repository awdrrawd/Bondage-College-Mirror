"use strict";
var ClubCardBuilderBackground = "ClubCardPlayBoard1";
var ClubCardBuilderDeckIndex = -1;
/** @type {null | ClubCard} */
var ClubCardBuilderFocus = null;
/** @type {ClubCard[]} */
var ClubCardBuilderList = [];
var ClubCardBuilderOffset = 0;
/** @type {number[]} */
var ClubCardBuilderDeckCurrent = [];
var ClubCardBuilderMinDeckSize = 30;
var ClubCardBuilderMaxDeckSize = 40;
/** @type {ClubCardTag} */
var ClubCardBuilderSelectedTag = "All Cards";

/**
 * @type {Record<ClubCardDefaultDecks, number[]>}
 */
const ClubCardBuilderDefaultDecksList = {
	["Default"]: [1000, 1001, 1004, 1006, 1007, 1010, 1011, 1012, 1014, 1020, 2000, 2002, 4000, 6000, 6001, 6002, 6003, 6004, 6006, 6008, 8000, 8002, 8003, 8004, 13001, 30000, 30014, 30016, 31000, 31004],
	["Princess Treatment"]: [1010, 1011, 10000, 10007, 10004, 10006, 10002, 10008, 6001, 6002, 6000, 6003, 8003, 1013, 18004, 7000, 7003, 7004, 7002, 7001, 18003, 8002, 30024, 16000, 10001, 3000, 30023, 3017, 1014, 2001],
	["Permanent Stay"]: [7006, 7011, 7004, 7009, 7005, 7003, 7008, 7001, 7000, 30017, 31001, 31000, 30016, 31005, 13001, 2004, 1023, 1004, 2000, 1024, 6006, 18009, 18005, 18004, 2005, 17001, 30008, 31002, 30003, 9000],
	["Pound Town"]: [14000, 14010, 4010, 14005, 4011, 14004, 14007, 14006, 14013, 14012, 14009, 14003, 14002, 30017, 30016, 31000, 31003, 31005, 2004, 1023, 1024, 14011, 30025, 3007, 3011, 3004, 3001, 3002, 3014, 3013],
};


/**
 * @type {Record<ClubCardTag, (card: ClubCard) => boolean>}
 */
const ClubCardBuilderFilterGroupFilters = {
	["All Cards"]: () => true,
	["Selected Cards"]: (card) => ClubCardBuilderDeckCurrent.includes(card.ID),
	["Reward Cards"]: (card) => !!card.Reward,
	["Event Cards"]: (card) => card.Type === "Event",
	Ungrouped: (card) => !card.Group && !card.Type,
	["Online Player"]: (card) => card.Group?.includes("Player") ?? false,
	ABDL: (card) => ["ABDLBaby", "ABDLMommy"].some(g => card.Group?.includes(g)),
	Asylum: (card) => ["AsylumPatient", "AsylumNurse"].some(g => card.Group?.includes(g)),
	College: (card) => ["CollegeStudent", "CollegeTeacher"].some(g => card.Group?.includes(g)),
	Criminal: (card) => card.Group?.includes("Criminal") ?? false,
	["Dominant / Mistress"]: (card) => ["Dominant", "Mistress"].some(g => card.Group?.includes(g)),
	Exhibitionist: (card) => card.Group?.includes("Exhibitionist") ?? false,
	Fetishist: (card) => card.Group?.includes("Fetishist") ?? false,
	Kemonomimi: (card) => card.Group?.includes("Kemonomimi") ?? false,
	Latex: (card) => card.Group?.includes("Latex") ?? false,
	Liability: (card) => card.Group?.includes("Liability") ?? false,
	Maid: (card) => card.Group?.includes("Maid") ?? false,
	["Pet / Owner"]: (card) => ["Pet", "Owner"].some(g => card.Group?.includes(g)),
	Police: (card) => card.Group?.includes("Police") ?? false,
	Porn: (card) => ["PornActress", "Porn", "Video"].some(g => card.Group?.includes(g)),
	Shibari: (card) => ["Shibari", "Knot", "Sensei"].some(g => card.Group?.includes(g)),
	Staff: (card) => card.Group?.includes("Staff") ?? false,
	["Submissive / Slave"]: (card) => ["Submissive", "Slave"].some(g => card.Group?.includes(g)),
};

var ClubCardBuilderRenameIndex = -1;
var ClubCardBuilderCustomizationIndex = "";
var ClubCardBuilderSelectedCardBack = 0;
/** @type {number | null} */
var ClubCardBuilderCardBackFocus = null;
var ClubCardBuilderCardBackCount = 14;
var ClubCardBuilderView = ClubCardList;

// All the default decks that NPCs can use
var ClubCardBuilderDefaultDeck = [1000, 1001, 1004, 1006, 1007, 1010, 1011, 1012, 1014, 1020, 2000, 2002, 4000, 6000, 6001, 6002, 6003, 6004, 6006, 6008, 8000, 8002, 8003, 8004, 13001, 30000, 30014, 30016, 31000, 31004];
var ClubCardBuilderMaidDeck = [1004, 1005, 1006, 1007, 1008, 1010, 1011, 1013, 1014, 2000, 2001, 2002, 3000, 3006, 4000, 6000, 6001, 6002, 6003, 6004, 9005, 10000, 10001, 10002, 30001, 30002, 30006, 30009, 30010, 30020];
var ClubCardBuilderDominantDeck = [1000, 1001, 1002, 1003, 1009, 1012, 1013, 1014, 2001, 2004, 2005, 3000, 3003, 3006, 4002, 4004, 4005, 8000, 8001, 8002, 8003, 8004, 9007, 9008, 30000, 30006, 30007, 30013, 31000, 31001];
var ClubCardBuilderPornDeck = [1002, 1003, 1016, 2003, 3001, 3002, 4003, 4006, 5000, 5001, 5002, 5003, 5004, 6000, 6001, 8000, 9000, 9001, 9002, 9006, 30004, 30005, 30014, 30015, 30016, 31002, 31003, 31004, 31005, 31006];
var ClubCardBuilderAsylumDeck = [1000, 1001, 1004, 1007, 1010, 1011, 1013, 5000, 6000, 6003, 7000, 7001, 7002, 7003, 7004, 7005, 7006, 7007, 10000, 10001, 11004, 11005, 30001, 30003, 30008, 30009, 30016, 30018, 31004, 31005];
var ClubCardBuilderABDLDeck = [1000, 1001, 1004, 1007, 1008, 1013, 1016, 4001, 4003, 6000, 6001, 6002, 7000, 7001, 7002, 10000, 10001, 10002, 10003, 10004, 10005, 11004, 11005, 11007, 30000, 30015, 30017, 30018, 30019, 30020];
var ClubCardBuilderCollegeDeck = [1000, 1001, 1010, 1011, 1014, 1016, 2000, 2001, 2002, 2004, 3006, 5000, 5002, 6001, 6004, 8001, 9003, 2005, 9004, 9006, 11004, 11005, 11006, 11007, 30000, 30001, 30002, 30006, 30010, 30011];
var ClubCardBuilderLiabilityDeck = [2000, 2001, 2002, 3001, 3002, 3003, 3004, 3005, 3007, 4002, 4004, 5000, 7001, 8001, 8002, 8003, 8004, 9000, 9001, 9002, 9003, 9004, 9005, 9006, 9007, 9008, 30018, 30019, 31000, 31002];

/** Whether exiting the builder should return you to the chatroom or, otherwise, the club card lounge. */
let ClubCardBuilderReturnToChatroom = false;

const ClubCardBuilderIDs = Object.freeze({
	root: "club-card-builder",
	deckList: "club-card-builder-deck-list",
	renameName: "club-card-builder-rename-name",
	renameInput: "club-card-builder-rename-input",
	cardBackGrid: "club-card-builder-card-back-grid",
	cardBackFocus: "club-card-builder-card-back-focus",
	filters: "club-card-builder-filters",
	tagsDropdown: "club-card-builder-tags",
	searchInput: "club-card-builder-search",
	defaultDecksDropdown: "club-card-builder-default-decks",
	deckCount: "club-card-builder-deck-count",
	saveButton: "club-card-builder-save",
	cardGrid: "club-card-builder-card-grid",
	cardFocus: "club-card-builder-card-focus",
	keywords: "club-card-builder-keywords",
});

/** @type {ClubCard} Empty card, to show the card backs */
const ClubCardBuilderNoCard = { ID: -1, Name: "" };

/**
 * Loads the deck # in memory so it can be edited
 * @param {number} Deck
 * @returns {void} - Nothing
 */
function ClubCardBuilderLoadDeck(Deck) {
	// Loads the default deck if no deck exists or the deck is invalid
	ClubCardBuilderDeckIndex = Deck;
	const playerDecks = Player.Game.ClubCard?.Deck ?? [];
	if ((playerDecks.length <= Deck) || (playerDecks[Deck].length < ClubCardBuilderMinDeckSize) || (playerDecks[Deck].length > ClubCardBuilderMaxDeckSize)) {
		ClubCardBuilderDeckCurrent = ClubCardBuilderDefaultDeck.slice();
		ClubCardBuilderFilterLoad();
		return;
	}

	// Loads the deck from the saved string
	ClubCardBuilderDeckCurrent = [];
	for (let Index = 0; Index < playerDecks[Deck].length; Index++)
		ClubCardBuilderDeckCurrent.push(playerDecks[Deck].charCodeAt(Index));

	// Prepares the filtered list
	ClubCardBuilderFilterLoad();
}

/**
 * Saves the modified deck as a string on the server
 * @returns {void} - Nothing
 */
function ClubCardBuilderSaveChanges() {
	const playerDecks = Player.Game.ClubCard?.Deck ?? [];
	while (playerDecks.length <= 10)
		playerDecks.push("");
	let Deck = "";
	for (let C of ClubCardBuilderDeckCurrent)
		Deck = Deck + String.fromCharCode(C);
	playerDecks[ClubCardBuilderDeckIndex] = Deck;
	ClubCardBuilderDeckIndex = -1;
	ServerAccountUpdate.QueueData({ Game: Player.Game }, true);
}

/**
 * Saves the modified deck as a string on the server
 * @param {boolean} Save - TRUE to save, FALSE to skip saving
 * @returns {void} - Nothing
 */
function ClubCardBuilderSaveName(Save) {
	if (Save) {
		if (Player.Game.ClubCard) {
			Player.Game.ClubCard.DeckName ??= [];
			while (Player.Game.ClubCard.DeckName.length <= 10)
				Player.Game.ClubCard.DeckName.push("");
			Player.Game.ClubCard.DeckName[ClubCardBuilderRenameIndex] = ElementValue(ClubCardBuilderIDs.renameInput).trim().substring(0, 20);
			ServerAccountUpdate.QueueData({ Game: Player.Game }, true);
		}
	}
	ClubCardBuilderRenameIndex = -1;
}

/**
 * Saves the selected card back on the server
 * @param {number} CardBack - the number of the saved card back
 * @returns {void} - Nothing
 */
function ClubCardBuilderSaveCardBack(CardBack) {
	if (Player.Game.ClubCard) {
		Player.Game.ClubCard.CardBack = CardBack;
		ServerAccountUpdate.QueueData({ Game: Player.Game }, true);
	}
	ClubCardBuilderCustomizationIndex = "";
}

/**
 * Opens the deck editor and remember if we came from an online room
 * @param {boolean} FromChatRoom - TRUE if we came from an online room
 * @returns {void} - Nothing
 */
function ClubCardBuilderShowScreen(FromChatRoom) {
	ClubCardBuilderReturnToChatroom = FromChatRoom;
	CommonSetScreen("MiniGame", "ClubCardBuilder");
}

/**
 * Resets the search and tag selection when we finish editing the deck
 * @returns {void} - Nothing
 */
function ClubCardBuilderFinishEdit() {
	ClubCardBuilderView = ClubCardList.slice();
	ClubCardBuilderSelectedTag = "All Cards";
}

/**
 * Handles input in the text box for cards search
 * @returns {void} - Nothing
 */
function ClubCardBuilderInputChanged() {
	let Input = ElementValue(ClubCardBuilderIDs.searchInput);
	Input = Input.trim().toLowerCase();
	if (Input == "") {
		ClubCardBuilderView = ClubCardList.slice();
		ClubCardBuilderFilterLoad();
	} else {
		ClubCardBuilderView = ClubCardList.filter(C => ClubCardTextGet("Title " + C.Name).toLowerCase().includes(Input) || ClubCardTextGet("Text " + C.Name).toLowerCase().includes(Input) || C.Group?.some(g => ClubCardTextGet("Group" + g).toLowerCase().includes(Input)));
		if (ClubCardBuilderOffset >= ClubCardBuilderView.length) ClubCardBuilderOffset = 0;
		ClubCardBuilderFilterLoad();
	}
}

/**
 * Loads the filtered cards
 * @returns {void} - Nothing
 */
function ClubCardBuilderFilterLoad() {
	ClubCardBuilderFocus = null;
	ClubCardBuilderList = [];
	ClubCardBuilderOffset = 0;
	for (let Card of ClubCardBuilderView) {
		if (!Card.Reward || (Player.Game.ClubCard?.Reward?.indexOf(String.fromCharCode(Card.ID)) ?? -1) >= 0) {
			if (ClubCardBuilderFilterGroupFilters[ClubCardBuilderSelectedTag](Card)) ClubCardBuilderList.push({...Card});
		}
	}

	for (let Card of ClubCardBuilderList)
		if (Card.RequiredLevel == null)
			Card.RequiredLevel = 1;
	ClubCardBuilderList.sort((a, b) => {
		const aTypePriority = !a.Type || a.Type === "Member" ? 0 : 1;
		const bTypePriority = !b.Type || b.Type === "Member" ? 0 : 1;

		if (aTypePriority !== bTypePriority) {
			return aTypePriority - bTypePriority;
		}

		const aLevel = a.RequiredLevel ?? 0;
		const bLevel = b.RequiredLevel ?? 0;

		if (aLevel !== bLevel) {
			return aLevel - bLevel;
		}

		return a.Name.localeCompare(b.Name);
	});
	if (ClubCardBuilderList.length > 0) ClubCardBuilderFocus = ClubCardBuilderList[0];
}

/**
 * Loads the club card deck builder
 * @type {ScreenLoadHandler}
 */
async function ClubCardBuilderLoad() {
	ClubCardCommonLoad();
	await ClubCardLoadCaption();
	ClubCardBuilderDeckIndex = -1;
	ClubCardBuilderRenameIndex = -1;
	ClubCardBuilderCustomizationIndex = "";
	ElementCreate({
		tag: "div",
		attributes: { id: ClubCardBuilderIDs.root, "screen-generated": CurrentScreen },
		classList: ["HideOnPopup"],
		parent: document.body,
	});
	// Before fitting the labels
	ClubCardBuilderResize(true);
	ClubCardBuilderShowView();
}

/**
 * Returns the deck name on slot "Deck"
 * @param {number} Deck - The deck #
 * @returns {string} - The deck name or Deck #X if no name is assigned
 */
function ClubCardBuilderGetDeckName(Deck) {
	return Player.Game.ClubCard?.DeckName?.[Deck] || TextGet("DeckNumber") + (Deck + 1).toString();
}

/**
 * Returns TRUE if the deck being edited has a valid number of cards
 * @returns {boolean}
 */
function ClubCardBuilderDeckIsValid() {
	return (ClubCardBuilderDeckCurrent.length >= ClubCardBuilderMinDeckSize) && (ClubCardBuilderDeckCurrent.length <= ClubCardBuilderMaxDeckSize);
}

/**
 * Adds the card to the deck being edited, or removes it if it's already in
 * @param {ClubCard} Card - The card to add or remove
 * @returns {void} - Nothing
 */
function ClubCardBuilderToggleCard(Card) {
	const Index = ClubCardBuilderDeckCurrent.indexOf(Card.ID);
	if (Index >= 0) ClubCardBuilderDeckCurrent.splice(Index, 1);
	else ClubCardBuilderDeckCurrent.push(Card.ID);
}

/**
 * Creates a card button with its "selected" marker
 * @param {ClubCard} Card - The card to show
 * @param {null | ClubCardElementOptions} [Options] - Display options of the card
 * @returns {HTMLButtonElement}
 */
function ClubCardBuilderCreateSlot(Card, Options = null) {
	return ElementButton.Create(null, null, { noStyling: true }, {
		button: {
			classList: ["club-card-builder-slot"],
			children: [
				ClubCardCreateCardElement(Card, Options),
				{ tag: "img", classList: ["club-card-builder-selected"], attributes: { src: "Screens/MiniGame/ClubCardBuilder/Selected.png", alt: "" } },
			],
		},
	});
}

/**
 * Returns the card button of an event
 * @param {Event} ev
 * @returns {null | HTMLButtonElement}
 */
function ClubCardBuilderGetSlot(ev) {
	return (ev.target instanceof Element) ? ev.target.closest("button.club-card-builder-slot") : null;
}

/**
 * Returns the card of a card button
 * @param {null | Element} Slot
 * @returns {null | ClubCard}
 */
function ClubCardBuilderGetSlotCard(Slot) {
	const Elem = /** @type {null | undefined | HTMLElement} */ (Slot?.querySelector(".club-card"));
	return (Elem ? ClubCardElementState.get(Elem)?.card : null) ?? null;
}

/**
 * Builds the current view, called when the view changes
 * @returns {void} - Nothing
 */
function ClubCardBuilderShowView() {
	const Root = document.getElementById(ClubCardBuilderIDs.root);
	if (!Root) return;
	Root.replaceChildren();
	if (ClubCardBuilderCustomizationIndex == "CardBack") {
		Root.append(ClubCardBuilderCreateCardBack());
		ClubCardBuilderRefreshCardBack();
	} else if (ClubCardBuilderRenameIndex >= 0) {
		Root.append(ClubCardBuilderCreateRename());
		document.getElementById(ClubCardBuilderIDs.renameInput)?.focus();
	} else if (ClubCardBuilderDeckIndex == -1) {
		Root.append(ClubCardBuilderCreateDeckSelect());
	} else {
		Root.append(ClubCardBuilderCreateDeckEdit());
		ClubCardBuilderRebuildCardGrid();
	}
	ClubCardFitLabels(Root);
}

/**
 * Creates the deck selection view: 10 decks with their rename buttons
 * @returns {HTMLElement}
 */
function ClubCardBuilderCreateDeckSelect() {
	return ElementCreate({
		tag: "section",
		children: [
			{ tag: "h1", classList: ["club-card-builder-title"], children: [TextGet("SelectDeck")] },
			{
				tag: "div",
				attributes: { id: ClubCardBuilderIDs.deckList },
				children: CommonRange(0, 9).map(Deck => ({
					tag: "div",
					classList: ["club-card-builder-deck"],
					children: [
						ElementButton.Create(null, () => { ClubCardBuilderLoadDeck(Deck); ClubCardBuilderShowView(); }, { label: ClubCardBuilderGetDeckName(Deck) }),
						ElementButton.Create(null, () => { ClubCardBuilderRenameIndex = Deck; ClubCardBuilderShowView(); }, { label: TextGet("RenameDeck") }),
					],
				})),
			},
			{
				tag: "div",
				classList: ["club-card-builder-toolbar"],
				children: [
					ElementButton.Create(null, () => {
						if (ClubCardBuilderReturnToChatroom) CommonSetScreen("Online", "ChatRoom");
						else CommonSetScreen("Room", "ClubCardLounge");
					}, { image: "Icons/Exit.png", tooltip: TextGet("Exit") }),
					ElementButton.Create(null, () => {
						ClubCardBuilderCardBackFocus = Player.Game.ClubCard?.CardBack ?? 0;
						ClubCardBuilderSelectedCardBack = Player.Game.ClubCard?.CardBack ?? 0;
						ClubCardBuilderCustomizationIndex = "CardBack";
						ClubCardBuilderShowView();
					}, { image: "Icons/ClubCard.png", tooltip: TextGet("ChangeCardBack") }),
					ElementButton.Create(null, () => {
						const background = Player.Game?.ClubCard?.Background ?? "ClubCardPlayBoard1";
						BackgroundSelectionMake(BackgroundsClubCardsTagList, background, (Name, setBackground) => {
							if (setBackground && Player.Game.ClubCard) {
								Player.Game.ClubCard.Background = Name;
								ServerAccountUpdate.QueueData({ Game: Player.Game }, true);
							}
							CommonSetScreen("MiniGame", "ClubCardBuilder");
						});
					}, { image: "Icons/Preference.png", tooltip: TextGet("ChangeCardBackGround") }),
				],
			},
		],
	});
}

/**
 * Creates the deck rename view
 * @returns {HTMLElement}
 */
function ClubCardBuilderCreateRename() {
	return ElementCreate({
		tag: "section",
		children: [
			{ tag: "h1", classList: ["club-card-builder-title"], children: [TextGet("RenameThisDeck")] },
			{ tag: "p", attributes: { id: ClubCardBuilderIDs.renameName }, children: [ClubCardBuilderGetDeckName(ClubCardBuilderRenameIndex)] },
			{ tag: "input", attributes: { id: ClubCardBuilderIDs.renameInput, type: "text", maxlength: 20 } },
			{
				tag: "div",
				classList: ["club-card-builder-toolbar"],
				children: [
					ElementButton.Create(null, () => { ClubCardBuilderSaveName(false); ClubCardBuilderShowView(); }, { image: "Icons/Cancel.png", tooltip: TextGet("UndoChanges") }),
					ElementButton.Create(null, () => { ClubCardBuilderSaveName(true); ClubCardBuilderShowView(); }, { image: "Icons/Accept.png", tooltip: TextGet("SaveChanges") }),
				],
			},
		],
	});
}

/**
 * Creates the card back selection view
 * @returns {HTMLElement}
 */
function ClubCardBuilderCreateCardBack() {
	return ElementCreate({
		tag: "section",
		eventListeners: { click: ClubCardBuilderClickCardBack, pointerover: ClubCardBuilderFocusCardBack },
		children: [
			{
				tag: "div",
				attributes: { id: ClubCardBuilderIDs.cardBackGrid },
				classList: ["club-card-builder-grid"],
				children: CommonRange(0, ClubCardBuilderCardBackCount).map(ClubCardBuilderCreateCardBackSlot),
			},
			{ tag: "div", attributes: { id: ClubCardBuilderIDs.cardBackFocus }, classList: ["club-card-builder-focus"] },
			{
				tag: "div",
				classList: ["club-card-builder-toolbar"],
				children: [
					ElementButton.Create(null, () => { ClubCardBuilderCustomizationIndex = ""; ClubCardBuilderShowView(); }, { image: "Icons/Cancel.png", tooltip: TextGet("UndoChanges") }),
					ElementButton.Create(null, () => { ClubCardBuilderSaveCardBack(ClubCardBuilderSelectedCardBack); ClubCardBuilderShowView(); }, { image: "Icons/Accept.png", tooltip: TextGet("SaveCardBack") }),
				],
			},
		],
	});
}

/**
 * Creates a card back button
 * @param {number} CardBack
 * @returns {HTMLButtonElement}
 */
function ClubCardBuilderCreateCardBackSlot(CardBack) {
	const Slot = ClubCardBuilderCreateSlot(ClubCardBuilderNoCard, { sleeve: CardBack });
	Slot.dataset.cardBack = CardBack.toString();
	Slot.setAttribute("aria-label", (CardBack + 1).toString());
	return Slot;
}

/**
 * Shows the hovered card back larger
 * @param {Event} ev
 */
function ClubCardBuilderFocusCardBack(ev) {
	const Slot = ClubCardBuilderGetSlot(ev);
	if (!Slot || (Number(Slot.dataset.cardBack) === ClubCardBuilderCardBackFocus)) return;
	ClubCardBuilderCardBackFocus = Number(Slot.dataset.cardBack);
	ClubCardBuilderRefreshCardBack();
}

/**
 * Selects the clicked card back
 * @param {Event} ev
 */
function ClubCardBuilderClickCardBack(ev) {
	const Slot = ClubCardBuilderGetSlot(ev);
	if (!Slot) return;
	ClubCardBuilderCardBackFocus = Number(Slot.dataset.cardBack);
	ClubCardBuilderSelectedCardBack = ClubCardBuilderCardBackFocus;
	ClubCardBuilderRefreshCardBack();
}

/**
 * Refreshes the card back view
 * @returns {void} - Nothing
 */
function ClubCardBuilderRefreshCardBack() {
	const Focus = document.getElementById(ClubCardBuilderIDs.cardBackFocus);
	if (!Focus) return;
	const Shown = /** @type {null | HTMLElement} */ (Focus.firstElementChild);
	if ((ClubCardBuilderCardBackFocus != null) && (Shown?.dataset.cardBack !== ClubCardBuilderCardBackFocus.toString()))
		Focus.replaceChildren(ClubCardBuilderCreateCardBackSlot(ClubCardBuilderCardBackFocus));
	for (const Slot of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`#${ClubCardBuilderIDs.root} .club-card-builder-slot`)))
		ClubCardSyncAttribute(Slot, "aria-pressed", (Slot.dataset.cardBack === ClubCardBuilderSelectedCardBack.toString()).toString());
}

/**
 * Creates the deck edition view, the card grid is filled by ClubCardBuilderRebuildCardGrid
 * @returns {HTMLElement}
 */
function ClubCardBuilderCreateDeckEdit() {
	return ElementCreate({
		tag: "section",
		eventListeners: {
			click: ClubCardBuilderClickCard,
			pointerover: ClubCardBuilderFocusCard,
			bcTouchHold: ClubCardBuilderHoldCard,
			pointerdown: ClubCardBuilderHideKeywords,
			contextmenu: ClubCardBuilderContextMenu,
		},
		children: [
			{
				tag: "div",
				attributes: { id: ClubCardBuilderIDs.filters },
				children: [
					ElementDropdown.Create(ClubCardBuilderIDs.tagsDropdown, Object.keys(ClubCardBuilderFilterGroupFilters), function () {
						ClubCardBuilderSelectedTag = /** @type {ClubCardTag} */ (this.value);
						ClubCardBuilderFilterLoad();
						ClubCardBuilderRebuildCardGrid();
					}),
					ElementCreateSearchInput(
						ClubCardBuilderIDs.searchInput,
						() => ClubCardList.map(i => ClubCardTextGet(i.Name)),
						{ onInput: () => { ClubCardBuilderInputChanged(); ClubCardBuilderRebuildCardGrid(); } },
					),
					ElementDropdown.Create(ClubCardBuilderIDs.defaultDecksDropdown, Object.keys(ClubCardBuilderDefaultDecksList), function () {
						ClubCardBuilderDeckCurrent = ClubCardBuilderDefaultDecksList[/** @type {ClubCardDefaultDecks} */ (this.value)]?.slice();
						ClubCardBuilderRefreshDeckEdit();
					}),
				],
			},
			ElementButton.Create(null, () => { ClubCardBuilderDeckCurrent = []; ClubCardBuilderRefreshDeckEdit(); }, { label: TextGet("Clear"), tooltip: TextGet("ClearHover"), tooltipPosition: "bottom" }, { button: { classList: ["club-card-builder-clear"] } }),
			{ tag: "div", attributes: { id: ClubCardBuilderIDs.deckCount } },
			{ tag: "div", attributes: { id: ClubCardBuilderIDs.cardGrid }, classList: ["club-card-builder-grid"] },
			{ tag: "div", attributes: { id: ClubCardBuilderIDs.cardFocus }, classList: ["club-card-builder-focus"] },
			{
				tag: "div",
				classList: ["club-card-builder-toolbar"],
				children: [
					ElementButton.Create(null, () => {
						ClubCardBuilderFinishEdit();
						ClubCardBuilderDeckIndex = -1;
						ClubCardBuilderShowView();
					}, { image: "Icons/Cancel.png", tooltip: TextGet("UndoChanges") }),
					ElementButton.Create(ClubCardBuilderIDs.saveButton, () => {
						if (!ClubCardBuilderDeckIsValid()) return;
						ClubCardBuilderFinishEdit();
						ClubCardBuilderSaveChanges();
						ClubCardBuilderShowView();
					}, { image: "Icons/Accept.png", tooltip: TextGet("SaveChanges") }),
					ElementButton.Create(null, () => {
						ClubCardBuilderOffset = ClubCardBuilderOffset + 30;
						if (ClubCardBuilderOffset >= ClubCardBuilderList.length) ClubCardBuilderOffset = 0;
						ClubCardBuilderRebuildCardGrid();
					}, { image: "Icons/Next.png", tooltip: TextGet("NextCards") }),
					ElementButton.Create(null, () => {
						ClubCardBuilderOffset = ClubCardBuilderOffset - 30;
						if (ClubCardBuilderOffset < 0) ClubCardBuilderOffset = Math.max(0, Math.floor((ClubCardBuilderList.length - 1) / 30) * 30);
						ClubCardBuilderRebuildCardGrid();
					}, { image: "Icons/Prev.png", tooltip: TextGet("PreviousCards") }),
				],
			},
			{ tag: "div", attributes: { id: ClubCardBuilderIDs.keywords }, classList: ["club-card-keywords"] },
		],
	});
}

/**
 * Rebuilds the card grid, after the card list or page changed
 * @returns {void} - Nothing
 */
function ClubCardBuilderRebuildCardGrid() {
	const Cards = ClubCardBuilderList.slice(ClubCardBuilderOffset, ClubCardBuilderOffset + 30);
	document.getElementById(ClubCardBuilderIDs.cardGrid)?.replaceChildren(...Cards.map(Card => ClubCardBuilderCreateSlot(Card)));
	ClubCardBuilderRefreshDeckEdit();
}

/**
 * Shows the hovered card larger
 * @param {Event} ev
 */
function ClubCardBuilderFocusCard(ev) {
	const Card = ClubCardBuilderGetSlotCard(ClubCardBuilderGetSlot(ev));
	if (!Card || (Card === ClubCardBuilderFocus)) return;
	ClubCardBuilderFocus = Card;
	ClubCardBuilderRefreshDeckEdit();
}

/**
 * Adds or removes the clicked card
 * @param {Event} ev
 */
function ClubCardBuilderClickCard(ev) {
	const Card = ClubCardBuilderGetSlotCard(ClubCardBuilderGetSlot(ev));
	if (!Card) return;
	ClubCardBuilderFocus = Card;
	ClubCardBuilderToggleCard(Card);
	ClubCardBuilderRefreshDeckEdit();
}

/**
 * Shows the keywords of a held card
 * @param {Event} ev
 */
function ClubCardBuilderHoldCard(ev) {
	if (!ClubCardBuilderGetSlot(ev)) return;
	ClubCardBuilderFocusCard(ev);
	document.getElementById(ClubCardBuilderIDs.keywords)?.toggleAttribute("data-held", true);
}

/** Hides the keywords of a held card */
function ClubCardBuilderHideKeywords() {
	document.getElementById(ClubCardBuilderIDs.keywords)?.removeAttribute("data-held");
}

/**
 * Stops a long press from opening the browser's menu
 * @param {Event} ev
 */
function ClubCardBuilderContextMenu(ev) {
	if (ClubCardBuilderGetSlot(ev)) ev.preventDefault();
}

/**
 * Refreshes the deck edition view
 * @returns {void} - Nothing
 */
function ClubCardBuilderRefreshDeckEdit() {
	const Focus = document.getElementById(ClubCardBuilderIDs.cardFocus);
	const Count = document.getElementById(ClubCardBuilderIDs.deckCount);
	if (!Focus || !Count) return;
	if (!Focus.firstElementChild || (ClubCardBuilderGetSlotCard(Focus.firstElementChild) !== ClubCardBuilderFocus)) {
		Focus.replaceChildren(ClubCardBuilderFocus
			? ClubCardBuilderCreateSlot(ClubCardBuilderFocus, { detailed: true })
			: ElementCreate({ tag: "p", children: [TextGet("ClickCard")] }));
		document.getElementById(ClubCardBuilderIDs.keywords)?.replaceChildren(...ClubCardCreateKeywordBoxes(ClubCardBuilderFocus));
	}
	for (const Slot of document.querySelectorAll(`#${ClubCardBuilderIDs.root} .club-card-builder-slot`))
		ClubCardSyncAttribute(Slot, "aria-pressed", ClubCardBuilderDeckCurrent.includes(ClubCardBuilderGetSlotCard(Slot)?.ID ?? -1).toString());
	Count.textContent = ClubCardBuilderGetDeckName(ClubCardBuilderDeckIndex) + " (" + ClubCardBuilderDeckCurrent.length + " / " + ClubCardBuilderMinDeckSize + "-" + ClubCardBuilderMaxDeckSize + ")";
	Count.toggleAttribute("data-invalid", !ClubCardBuilderDeckIsValid());
	document.getElementById(ClubCardBuilderIDs.saveButton)?.setAttribute("aria-disabled", (!ClubCardBuilderDeckIsValid()).toString());
}

/** @type {ScreenRunHandler} */
function ClubCardBuilderRun() {}

/**
 * Clicks are handled by the DOM elements
 * @type {MouseEventListener}
 */
function ClubCardBuilderClick() {}

/** @type {ScreenResizeHandler} */
function ClubCardBuilderResize() {
	ElementPositionFixed(ClubCardBuilderIDs.root, 0, 0, 2000, 1000);
}

/** @type {ScreenUnloadHandler} */
function ClubCardBuilderUnload() {
	ClubCardBuilderFinishEdit();
	ElementRemove(ClubCardBuilderIDs.root);
}
