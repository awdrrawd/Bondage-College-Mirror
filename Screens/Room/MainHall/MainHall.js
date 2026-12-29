"use strict";
var MainHallBackground = "MainHall";
/** @type {null | number} */
var MainHallStartEventTimer = null;
/** @type {null | number} */
var MainHallNextEventTimer = null;
var MainHallRandomEventOdds = 0;
/** @type {NPCCharacter} */
var MainHallMaid = /** @type {never} */ (null);
/** The max number of known tips */
var MainHallMaxTip = 38;
/** The index of the current tip */
var MainHallTip = 0;
/** The max delay to wait before changing the current tip */
var MainHallTipCycleDelay = 10000;
/**
 * The timer that tracks the last time the tip cycled
 * @type {number}
 */
var MainHallTipCycleTimer = 0;
var MainHallMaidWasCalledManually = false;
var MainHallAsylumOpen = true;
/**
 * Whether the player just got safeworded out of a chatroom and needs punishment
 */
var MainHallBeingPunished = false;
var MainHallFirstFrame = true;
/** @type {AssetLockType[]} */
var MainHallStrongLocks = ["CombinationPadlock", "PasswordPadlock", "TimerPasswordPadlock", "HighSecurityPadlock"];

/** @type {Partial<Record<AssetGroupItemName, AssetName>>[]} */

var MainHallPunishmentList = [
	{ ItemMouth: "BallGag", ItemHead: "LeatherBlindfold", ItemHands: "DuctTape" },
	{ ItemMouth: "HarnessBallGag", ItemArms: "LeatherArmbinder", ItemLegs: "LegBinder", ItemPelvis: "PolishedChastityBelt", ItemBreast: "PolishedChastityBra", ItemVulva: "VibratingDildo", ItemBoots: "LockingHeels",  ItemHead: "LeatherBlindfold", ItemHands: "LeatherMittens" },
	{ ItemMouth: "DildoPlugGag", ItemArms: "LeatherArmbinder", ItemLegs: "LeatherLegCuffs", ItemFeet: "LeatherAnkleCuffs", ItemPelvis: "PolishedChastityBelt", ItemBreast: "PolishedChastityBra", ItemVulva: "VibratingEgg", ItemBoots:"LockingHeels", ItemHead: "LeatherBlindfold", ItemHands: "LeatherMittens" },
	{ ItemMouth: "LatexBallMuzzleGag", ItemArms: "LatexBoxtieLeotard", ItemLegs: "LegBinder", ItemPelvis: "PolishedChastityBelt", ItemBreast: "PolishedChastityBra", ItemVulva: "WiredEgg", ItemBoots: "LockingHeels",  ItemHead: "LatexBlindfold", ItemHands: "LeatherMittens" },
	{ ItemMouth: "StitchedMuzzleGag", ItemArms: "StraitDress", ItemLegs: "HobbleSkirt", ItemPelvis: "PolishedChastityBelt", ItemBreast: "PolishedChastityBra", ItemVulva: "WiredEgg", ItemBoots: "LockingHeels",  ItemHead: "LeatherSlimMask", ItemHands: "LeatherMittens" },
	{ ItemMouth: "MuzzleGag", ItemArms: "BoxTieArmbinder", ItemLegs: "LeatherBelt", ItemPelvis: "PolishedChastityBelt", ItemBreast: "PolishedChastityBra", ItemVulva: "VibratingEgg", ItemBoots: "LockingHeels",  ItemHead: "LeatherBlindfold", ItemHands: "LeatherMittens" },
	{ ItemMouth: "HarnessPanelGag", ItemArms: "OrnateCuffs", ItemLegs: "OrnateLegCuffs", ItemFeet: "OrnateAnkleCuffs", ItemPelvis: "OrnateChastityBelt", ItemBreast: "OrnateChastityBra", ItemVulva: "VibratingDildo", ItemBoots:"LockingHeels", ItemHead: "FullBlindfold", ItemHands: "PolishedMittens "}
];

var MainHallPunishmentChoice = 0;
/** @type {BCColor} */
var MainHallRopeColor = "Default";

/**
 * Checks to see if the player needs help in any way
 * @returns {boolean} - True if player has any restraints or locks, False otherwise
 */
function MainHallPlayerNeedsHelpAndHasNoOwnerOrLoverItem() {
	let needsHelp = false;

	for (const appearance of Player.Appearance) {
		if (appearance.Asset.IsRestraint) {
			needsHelp = true;
			break;
		}

		for (const lock of MainHallStrongLocks) {
			if (appearance.Property?.LockedBy == lock) {
				needsHelp = true;
				break;
			}
		}
	}

	return needsHelp && !MainHallHasOwnerOrLoverItem();

}

/**
 * Checks if the maid will help the player or not.  Maids are disabled from the quarters or when playing hardcore.
 * @returns {boolean} - Returns true if the player still has time remaining after asking the maids to stop helping in the maid quarters
 */
function MainHallIsMaidsDisabled() { return MaidQuartersIsMaidsDisabled(); }

/**
 * Checks if the maid will not help the player because she's playing on hardcore
 * @returns {boolean} - Returns TRUE if the difficulty is hardcore or more
 */
function MainHallMaidsPlayingHardcore() { return (Player.GetDifficulty() >= 2); }

/**
 * Checks for the dialog options to help the player know how much time is left before the maids can help them
 * @returns {boolean} - Returns TRUE if the remaining duration fits within the time range
 */
function MainHallMaidsDisabledMinutesLeft() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire > 0 && expire < 600000 && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledHourLeft() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= 600000 && expire < MS_PER_HOUR && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledDaysLeft1() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= MS_PER_HOUR && expire < MS_PER_DAY && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledDaysLeft2() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= 1 * MS_PER_DAY && expire < 2 * MS_PER_DAY && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledDaysLeft3() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= 2 * MS_PER_DAY && expire < 3 * MS_PER_DAY && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledDaysLeft4() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= 3 * MS_PER_DAY && expire < 4 * MS_PER_DAY && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledDaysLeft5() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= 4 * MS_PER_DAY && expire < 5 * MS_PER_DAY && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledDaysLeft6() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= 5 * MS_PER_DAY && expire < 6 * MS_PER_DAY && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledDaysLeft7() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire >= 6 * MS_PER_DAY && expire < MS_PER_WEEK && Player.GetDifficulty() < 2); }
function MainHallMaidsDisabledBegForMore() { return (LogValue("MaidsDisabled", "Maid") ?? 0) > CurrentTime && Player.GetDifficulty() < 2; }

/**
 * Checks for the dialog options to help the maid determine which dialog options she can give the player to extend the duration
 * @returns {boolean} - Returns TRUE if the remaining duration fits within the time range
 */
function MainHallMaidsDisabledAtLeast30MinutesLeft() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire < 30 * MS_PER_MIN); }
function MainHallMaidsDisabledAtLeast1HourLeft() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire < MS_PER_HOUR); }
function MainHallMaidsDisabledAtLeastDaysLeft7() { const expire = (LogValue("MaidsDisabled", "Maid") ?? 0) - CurrentTime; return (expire < MS_PER_WEEK); }

/**
 * Checks if the dialog option to trick the maid is available
 * @returns {boolean} - Returns TRUE if the maid can be tricked
 */
function MainHallCanTrickMaid() { return (ManagementIsClubSlave() && SarahUnlockQuest); }

/**
 * Checks, if the player has an owner or lover lock on her
 * @returns {boolean} - Returns true, if the player has either a lover or owner item on herself, false otherwise
 */
function MainHallHasOwnerOrLoverItem() { return InventoryCharacterHasOwnerOnlyRestraint(Player) || InventoryCharacterHasLoverOnlyRestraint(Player) || InventoryCharacterHasFamilyOnlyRestraint(Player); }
function MainHallHasOwnerItemAndMaidsNotDisabled() { return !MainHallIsMaidsDisabled() && InventoryCharacterHasOwnerOnlyRestraint(Player); }
function MainHallHasLoverItemAndMaidsNotDisabled() { return !MainHallIsMaidsDisabled() && InventoryCharacterHasLoverOnlyRestraint(Player); }
function MainHallHasFamilyItemAndMaidsNotDisabled() { return !MainHallIsMaidsDisabled() && InventoryCharacterHasFamilyOnlyRestraint(Player); }
function MainHallHasSlaveCollarAndMaidsNotDisabled() { return !MainHallIsMaidsDisabled() && InventoryIsWorn(Player, "ItemNeck", "SlaveCollar"); }
function MainHallPlayerNeedsHelpAndHasNoOwnerOrLoverItemAndMaidsNotDisabled() { return !MainHallIsMaidsDisabled() && MainHallPlayerNeedsHelpAndHasNoOwnerOrLoverItem(); }

/**
 * Returns TRUE if the main hall sub-screen is allowed for the player, check for owner rules
 * @param {keyof typeof MainHallAllowIDToScreenMap} room - The screen ID to validate (A is club shop)
 * @returns {boolean} - Returns true, if the screen is allowed
 */
function MainHallAllow(room) {
	if (!Player.IsOwned()) return true;
	const ID = MainHallAllowIDToScreenMap[room];
	if (!ID) return true;
	return !LogContain("BlockScreen", "OwnerRule", ID);
}

const MainHall = (() => {
	/** @returns {boolean} */
	function canMove() {
		return Player.CanWalk() && (!Player.IsRestrained() || !Player.GameplaySettings.OfflineLockedRestrained);
	}

	/**
	 * @param {keyof typeof MainHallAllowIDToScreenMap} room
	 * @returns {boolean}
	 */
	function canEnter(room) {
		return canMove() && MainHallAllow(room);
	}

	/** @returns {boolean} */
	function rescueIdle() {
		return MainHallStartEventTimer === null || MainHallNextEventTimer === null;
	}

	/** @returns {boolean} */
	function maidDrinkAccess() {
		return !canMove() && Player.CanWalk() && MaidQuartersOnlineDrinkStarted;
	}

	/** @returns {boolean} */
	function bountyAccess() {
		return !canMove() && Player.CanWalk()
			&& (InventoryIsWorn(Player, "ItemMisc", "BountySuitcase") || InventoryIsWorn(Player, "ItemMisc", "BountySuitcaseEmpty"));
	}

	return {
		ids: Object.freeze({
			screen: "main-hall-screen",
			leftRooms: "main-hall-left-rooms",
			rightRooms: "main-hall-right-rooms",
			tip: "main-hall-tip",
			tipBox: "main-hall-tip-box",
			tipPrev: "main-hall-tip-prev",
			tipNext: "main-hall-tip-next",
			online: "main-hall-online",
			rescue: "main-hall-rescue",
			progress: "main-hall-progress",
			footer: "main-hall-footer",
			/** @param {string} name */
			buttonId: (name) => `main-hall-${name}`,
		}),

		/** @type {Record<string, MainHallButton>} */
		buttons: {
			exit: {
				label: "Exit",
				icon: "Icons/Exit.png",
				callback: () => {
					if (window.confirm(TextGet("ExitConfirm"))) {
						ServerAccountUpdate.SyncToServer();
						location.reload();
					}
				},
				group: "right",
			},
			appearance: {
				label: "Appearance",
				icon: "Icons/Dress.png",
				callback: () => CharacterAppearanceLoadCharacter(Player),
				predicate: () => Player.CanChangeOwnClothes(),
				group: "right",
			},
			profile: {
				label: "Profile",
				icon: "Icons/Character.png",
				callback: () => InformationSheetLoadCharacter(Player),
				group: "right",
			},
			chatRooms: {
				label: "ChatRooms",
				icon: "Icons/Chat.png",
				callback: () => MainHallMoveToChatSelect(),
				group: "right",
			},
			gambling: {
				label: "Gambling",
				icon: "Icons/Random.png",
				callback: () => MainHallWalk("Gambling"),
				predicate: () => canEnter("Gambling"),
				group: "left",
			},
			prison: {
				label: "Prison",
				icon: "Icons/Cage.png",
				callback: () => MainHallWalk("Prison"),
				predicate: () => canEnter("Prison"),
				group: "left",
			},
			photographic: {
				label: "Photographic",
				icon: "Icons/Camera.png",
				callback: () => MainHallWalk("Photographic"),
				predicate: () => canEnter("Photographic"),
				group: "left",
			},
			stable: {
				label: "Stable",
				icon: "Icons/Horse.png",
				callback: () => MainHallWalk("Stable"),
				predicate: () => canEnter("Stable"),
				group: "left",
			},
			magic: {
				label: "Magic",
				icon: "Icons/Magic.png",
				callback: () => MainHallWalk("Magic"),
				predicate: () => canEnter("Magic"),
				group: "left",
			},
			nursery: {
				label: "Nursery",
				icon: "Icons/Diaper.png",
				callback: () => MainHallWalk("Nursery"),
				predicate: () => canEnter("Nursery"),
				group: "left",
			},
			cafe: {
				label: "Cafe",
				icon: "Icons/Refreshsments.png",
				callback: () => MainHallWalk("Cafe"),
				predicate: () => canEnter("Cafe") || maidDrinkAccess(),
				group: "left",
			},
			arcade: {
				label: "Arcade",
				icon: "Icons/Arcade.png",
				callback: () => MainHallWalk("Arcade"),
				predicate: () => canEnter("Arcade"),
				group: "left",
			},
			shop: {
				label: "Shop",
				icon: "Icons/Shop.png",
				callback: () => MainHallWalk("Shop"),
				predicate: () => canEnter("Shop"),
				group: "right",
			},
			privateRoom: {
				label: "PrivateRoom",
				icon: "Icons/Private.png",
				callback: () => MainHallWalk("Private"),
				predicate: () => canMove() && !LogQuery("LockOutOfPrivateRoom", "Rule") && MainHallAllow("Private"),
				group: "right",
			},
			introduction: {
				label: "IntroductionClass",
				icon: "Icons/Introduction.png",
				callback: () => MainHallWalk("Introduction"),
				predicate: () => canEnter("Introduction"),
				group: "right",
			},
			maidQuarters: {
				label: "MaidQuarters",
				icon: "Icons/Maid.png",
				callback: () => MainHallWalk("MaidQuarters"),
				predicate: () => canEnter("MaidQuarters") || maidDrinkAccess(),
				group: "right",
			},
			management: {
				label: "ClubManagement",
				icon: "Icons/Management.png",
				callback: () => MainHallWalk("Management"),
				predicate: () => canMove(),
				group: "right",
			},
			clubCard: {
				label: "ClubCard",
				icon: "Icons/ClubCard.png",
				callback: () => MainHallWalk("ClubCardLounge"),
				predicate: () => canEnter("ClubCard"),
				group: "right",
			},
			kidnapLeague: {
				label: "KidnapLeague",
				icon: "Icons/Kidnap.png",
				callback: () => MainHallWalk("KidnapLeague"),
				predicate: () => canEnter("KidnapLeague") || bountyAccess(),
				group: "right",
			},
			shibariDojo: {
				label: "ShibariDojo",
				icon: "Icons/Dojo.png",
				callback: () => MainHallWalk("Shibari"),
				predicate: () => canEnter("ShibariDojo"),
				group: "right",
			},
			sarah: {
				label: () => SarahRoomLabel(),
				icon: "Icons/Explore.png",
				callback: () => MainHallWalk("Sarah"),
				predicate: () => canEnter("Sarah") && SarahRoomAvailable,
				group: "right",
			},
			crafting: {
				label: "Crafting",
				icon: "Icons/Crafting.png",
				callback: () => CraftingShowScreen(false),
				predicate: () => canEnter("Crafting"),
				group: "right",
			},
			trouble: {
				label: "LookForTrouble",
				icon: "Icons/Question.png",
				callback: () => MainHallWalk("Trouble"),
				predicate: () => canEnter("Trouble"),
				group: "right",
			},
			slaveMarket: {
				label: "SlaveMarket",
				icon: "Icons/Gavel.png",
				callback: () => MainHallWalk("SlaveMarket"),
				predicate: () => canEnter("SlaveMarket"),
				group: "right",
			},
			cell: {
				label: "Cell",
				icon: "Icons/Cell.png",
				callback: () => MainHallWalk("Cell"),
				predicate: () => canEnter("Cell"),
				group: "right",
			},
			platform: {
				label: "Platform",
				icon: "Icons/Platform.png",
				callback: () => MainHallWalk("PlatformIntro"),
				predicate: () => canEnter("Platform") && !ManagementIsClubSlave(),
				group: "right",
			},
			larpBattle: {
				label: "LARPBattle",
				icon: "Icons/Battle.png",
				callback: () => MainHallWalk("LARP"),
				predicate: () => canEnter("LARPBattle") && !ManagementIsClubSlave(),
				group: "right",
			},
			college: {
				label: "College",
				icon: "Icons/College.png",
				callback: () => MainHallWalk("CollegeEntrance"),
				predicate: () => canEnter("College") && !ManagementIsClubSlave(),
				group: "right",
			},
			asylum: {
				label: "Asylum",
				icon: "Icons/Asylum.png",
				callback: () => MainHallWalk("AsylumEntrance"),
				predicate: () => canEnter("Asylum") && MainHallAsylumOpen,
				group: "right",
			},
			magicSchool: {
				label: "MagicSchool",
				icon: "Icons/MagicSchool.png",
				callback: () => MainHallWalk("MagicSchoolLaboratory"),
				predicate: () => canEnter("MagicSchool") && Player.CanChangeOwnClothes(),
				group: "right",
			},
			poker: {
				label: "Poker",
				icon: "Icons/Poker.png",
				callback: () => MainHallWalk("Poker"),
				predicate: () => canEnter("Poker") && Player.CanChangeOwnClothes() && Player.CanTalk() && !Player.IsRestrained(),
				group: "right",
			},
			infiltration: {
				label: "Infiltration",
				icon: "Icons/Infiltration.png",
				callback: () => MainHallWalk("Infiltration"),
				predicate: () => canEnter("Infiltration") && Player.CanChangeOwnClothes(),
				group: "right",
			},
			movieStudio: {
				label: "MovieStudio",
				icon: "Icons/MovieStudio.png",
				callback: () => MainHallWalk("MovieStudio"),
				predicate: () => canEnter("MovieStudio") && Player.CanChangeOwnClothes(),
				group: "right",
			},
			changelog: {
				label: "OpenChangelog",
				icon: "Icons/Changelog.png",
				callback: () => MainHallOpenChangelog(),
				group: "footer",
			},
			requestMaid: {
				label: "RequestMaid",
				icon: "Icons/ServiceBell.png",
				callback: () => {
					if (MainHallNextEventTimer == null) {
						AudioPlayInstantSound("Audio/BellSmall.mp3");
						MainHallStartEventTimer = CommonTime();
						MainHallNextEventTimer = CommonTime() + 40000 + Math.floor(Math.random() * 40000);
						MainHallMaidWasCalledManually = true;
					}
				},
				predicate: () => rescueIdle(),
				group: "footer",
			},
			preference: {
				label: "Preferences",
				icon: "Icons/Preference.png",
				callback: () => PreferenceOpen(),
				group: "footer",
			},
		},

		/**
		 * @param {MainHallButton["group"]} group
		 * @returns {[string, MainHallButton][]}
		 */
		buttonsIn(group) {
			return CommonEntries(this.buttons).filter(([, def]) => def.group === group);
		},

		/**
		 * @param {string} name
		 * @returns {HTMLButtonElement}
		 */
		createButton(name) {
			const def = this.buttons[name];
			/** @type {ElementButton.Options["tooltipPosition"]} */
			const tooltipPosition = def.group === "left" ? "right" : "left";
			return ElementButton.Create(this.ids.buttonId(name), () => {
				if (def.predicate?.() ?? true) def.callback();
			}, {
				image: def.icon,
				tooltip: TextGet(CommonUnwrapThunk(def.label)),
				tooltipPosition,
			});
		},

		/** @returns {void} */
		loadUi() {
			if (ElementWrap(this.ids.screen)) return;

			const leftRooms = ElementCreate({
				tag: "div",
				attributes: { id: this.ids.leftRooms },
				classList: ["main-hall-rooms", "main-hall-rooms-left"],
				children: this.buttonsIn("left").map(([name]) => this.createButton(name)),
			});
			const rightRooms = ElementCreate({
				tag: "div",
				attributes: { id: this.ids.rightRooms },
				classList: ["main-hall-rooms", "main-hall-rooms-right"],
				children: this.buttonsIn("right").map(([name]) => this.createButton(name)),
			});
			const footer = ElementCreate({
				tag: "div",
				attributes: { id: this.ids.footer },
				classList: ["main-hall-footer"],
				children: [
					{
						tag: "div",
						attributes: { id: this.ids.tipBox },
						classList: ["main-hall-tip-box"],
						eventListeners: {
							wheel: (event) => {
								event.preventDefault();
								this.shiftTip(event.deltaY > 0 ? 1 : -1);
							},
						},
						children: [
							ElementButton.Create(this.ids.tipPrev, () => this.shiftTip(-1), {
								label: "‹",
								noStyling: true,
							}),
							{
								tag: "p",
								attributes: { id: this.ids.tip },
								classList: ["main-hall-tip"],
							},
							ElementButton.Create(this.ids.tipNext, () => this.shiftTip(1), {
								label: "›",
								noStyling: true,
							}),
						],
					},
					{
						tag: "div",
						classList: ["main-hall-status"],
						children: [
							{
								tag: "span",
								attributes: { id: this.ids.online },
								classList: ["main-hall-online"],
							},
							...this.buttonsIn("footer").map(([name]) => this.createButton(name)),
						],
					},
					{
						tag: "div",
						attributes: { id: this.ids.rescue, hidden: true },
						classList: ["main-hall-rescue"],
						children: [
							{
								tag: "span",
								classList: ["main-hall-rescue-label"],
								children: [TextGet("RescueIsComing")],
							},
							{
								tag: "div",
								attributes: {
									id: this.ids.progress,
									role: "progressbar",
									"aria-valuemin": "0",
									"aria-valuemax": "100",
									"aria-valuenow": "0",
								},
								classList: ["progress-bar"],
								children: [{ tag: "div", classList: ["progress-bar-fill"] }],
							},
						],
					},
				],
			});

			ElementDOMScreen.getTemplate(this.ids.screen, {
				parent: document.body,
				leftContent: [leftRooms],
				rightContent: [rightRooms],
			}, {
				screen: { children: [footer] },
			});
			this.updateUi();
		},

		/** @returns {void} */
		updateUi() {
			const root = ElementWrap(this.ids.screen);
			if (!root) return;

			for (const [name, def] of Object.entries(this.buttons)) {
				const button = ElementWrap(this.ids.buttonId(name));
				if (!button) continue;
				button.toggleAttribute("disabled", !(def.predicate?.() ?? true));
				if (typeof def.label === "function") {
					button.querySelector(".button-tooltip")?.replaceChildren(TextGet(CommonUnwrapThunk(def.label)));
				}
			}

			ElementSetText(this.ids.tip, TextGet("Tip" + MainHallTip));

			const idle = rescueIdle();
			ElementSetText(this.ids.online, `${TextGet("OnlinePlayers")} ${CurrentOnlinePlayers}`);

			ElementWrap(this.ids.rescue)?.toggleAttribute("hidden", idle);

			const progress = ElementWrap(this.ids.progress);
			const fill = progress?.querySelector(".progress-bar-fill");
			if (progress && !idle && MainHallStartEventTimer != null && MainHallNextEventTimer != null) {
				const value = Math.round((1 - ((MainHallNextEventTimer - CommonTime()) / (MainHallNextEventTimer - MainHallStartEventTimer))) * 100);
				progress.setAttribute("aria-valuenow", value.toString());
				if (fill instanceof HTMLElement) fill.style.width = `${value}%`;
			}

			this.syncUiVisibility();
		},

		/**
		 * @param {number} delta
		 * @returns {void}
		 */
		shiftTip(delta) {
			MainHallTip = (MainHallTip + delta + MainHallMaxTip) % MainHallMaxTip;
			MainHallTipCycleTimer = CommonTime();
			ElementSetText(this.ids.tip, TextGet(`Tip${MainHallTip}`));
		},

		/** @returns {void} */
		syncUiVisibility() {
			ElementWrap(this.ids.screen)?.toggleAttribute("hidden", CurrentCharacter != null);
		},
	};
})();

/**
 * Loads the main hall by setting up the NPCs, CSVs and global variables required.
 * @type {ScreenLoadHandler}
 */
async function MainHallLoad() {

	// Loads the variables and dialog
	ChatSearchSafewordAppearance = null;
	PoseSetActive(Player, null);
	if (ChatSearchPreviousActivePose != null) {
		ServerSend("ChatRoomCharacterPoseUpdate", { Pose: Player.ActivePose });
		ChatSearchPreviousActivePose = null;
	}
	MainHallBackground = Player.VisualSettings.MainHallBackground ?? "MainHall";
	MainHallStartEventTimer = null;
	MainHallNextEventTimer = null;
	if (MainHallMaid) {
		CharacterDelete(MainHallMaid);
		MainHallMaid = /** @type {never} */ (null);
	}
	MainHallMaid = CharacterLoadNPC("NPC_MainHall_Maid");
	MainHallMaid.AllowItem = false;
	await CommonReadCSV(ScreenFileGetDialog("NPC_Management_RandomGirl", "Room", "Management"));
	await CommonReadCSV(ScreenFileGetDialog("NPC_KidnapLeague_RandomKidnapper", "Room", "KidnapLeague"));
	await CommonReadCSV(ScreenFileGetDialog("NPC_Private_Custom", "Room", "Private"));
	await CommonReadCSV(ScreenFileGetDialog("NPC_AsylumEntrance_KidnapNurse", "Room", "AsylumEntrance"));
	await CommonReadCSV(ScreenFileGetDialog("NPC_AsylumEntrance_EscapedPatient", "Room", "AsylumEntrance"));
	await CommonReadCSV(ScreenFileGetDialog("NPC_Prison_Police", "Room", "Prison"));
	TextPrefetch("Character", "Appearance");
	TextPrefetch("Character", "InformationSheet");
	TextPrefetch("Character", "Relog");
	TextPrefetch("Online", "ChatSearch");
	MainHall.loadUi();
}

/**
 * Runs the main hall screen
 * @returns {void} - Nothing
 */
function MainHallRun() {
	// A maid will introduce the player to the club and explain the basic rules
	MainHallMaidIntroduction();

	// Calls the other screens that could trigger
	KidnapLeagueResetOnlineBountyProgress();
	MainHallCycleTips();
	PandoraPenitentiaryCreate();

	// Out of punishment mode
	if (!MainHallBeingPunished) {

		const maidIsReady = MainHallMaid && MainHallMaid.Dialog && MainHallMaid.Dialog.length > 0;

		// We return to the last online chat room if possible
		if (MainHallFirstFrame) {
			if (Player.LastChatRoom?.Space !== undefined && AsylumGGTSGetLevel(Player) <= 5 && (!MainHallMaid || MainHallMaid.Stage === "0")) {
				if (Player.ImmersionSettings?.ReturnToChatRoom) {
					const { Female, Male } = Player.GenderSettings.AutoJoinSearch;
					/** @type {ScreenSpecifier} */
					let screen = Female || Male ? ["Room", "MainHall"] : ["Online", "ChatSelect"];
					/** @type {ChatSearchLobbyOptions} */
					const options = {};
					if (Player.LastChatRoom.Space === "Asylum") {
						options.Background = "AsylumEntrance";
						options.BackgroundTagList = [BackgroundsTagAsylum];
						screen = ["Room", "AsylumEntrance"];
					}
					ChatSearchStart(Player.LastChatRoom.Space, screen, options);
					MainHall.syncUiVisibility();
					return;
				} else {
					ChatRoomSetLastChatRoom(null);
				}
			}
			MainHallFirstFrame = false;
		} else if (!CurrentCharacter && maidIsReady) {
			// We're not talking to anyone, and the maid is here

			// If the player logged into new version
			if (CommonVersionUpdated) {
				CommonVersionUpdated = false;
				CharacterSetCurrent(MainHallMaid);
				MainHallMaid.Stage = "200";
				MainHallMaid.CurrentDialog = DialogFind(MainHallMaid, "ClubUpdated");
				MainHall.syncUiVisibility();
				return;
			}

			// If the player is dressed up while being a club slave, the maid intercepts her
			if (ManagementIsClubSlave() && LogQuery("BlockChange", "Rule") && !Player.IsNaked()) {
				MainHallMaid.Stage = "50";
				MainHallMaid.CurrentDialog = DialogFind(MainHallMaid, "ClubSlaveMustBeNaked");
				CharacterRelease(MainHallMaid);
				CharacterSetCurrent(MainHallMaid);
				MainHallStartEventTimer = null;
				MainHallNextEventTimer = null;
				MainHall.syncUiVisibility();
				return;
			}

			// If the player is a Mistress but her Dominant reputation has fallen & stage is not
			if (LogQuery("ClubMistress", "Management") && (ReputationGet("Dominant") < 50) && (CheatFactor("CantLoseMistress", 0) == 1) && Player.CanTalk()) {
				CharacterSetCurrent(MainHallMaid);
				MainHallMaid.Stage = "60";
				MainHallMaid.CurrentDialog = DialogFind(MainHallMaid, "MistressExpulsionIntro");
				MainHall.syncUiVisibility();
				return;
			}

		}

	}

	// If we must send a maid to rescue the player
	if (MainHallMaid !== null && (MainHallNextEventTimer != null) && (CommonTime() >= MainHallNextEventTimer)) {
		MainHallMaid.Stage = "0";
		CharacterRelease(MainHallMaid);
		CharacterSetCurrent(MainHallMaid);
		MainHallStartEventTimer = null;
		MainHallNextEventTimer = null;
		MainHallMaidWasCalledManually = false;
	}

	// Start the rescue progress, if needed
	if ((MainHallStartEventTimer == null) && (MainHallNextEventTimer == null)) {
		if ( (!Player.GameplaySettings || !Player.GameplaySettings.DisableAutoMaid) && ((!Player.CanInteract() || !Player.CanWalk() || !Player.CanTalk() || Player.IsShackled()))) {
			MainHallStartEventTimer = CommonTime();
			MainHallNextEventTimer = CommonTime() + 40000 + Math.floor(Math.random() * 40000);
		}
		MainHallMaidWasCalledManually = false;
	} else if (!MainHallMaidWasCalledManually && !((!Player.CanInteract() || !Player.CanWalk() || !Player.CanTalk() || Player.IsShackled()))) {
		MainHallStartEventTimer = null;
		MainHallNextEventTimer = null;
	}

	MainHall.syncUiVisibility();
}

/**
 * Draws the main hall screen
 * @returns {void} - Nothing
 */
function MainHallDraw() {
	DrawCharacter(Player, 750, 0, 1);
	MainHall.updateUi();
}

/**
 * Advance to the next tip after the cycle delay
 */
function MainHallCycleTips() {
	if (MainHallTipCycleTimer + MainHallTipCycleDelay <= CommonTime()) {
		MainHall.shiftTip(1);
	}
}

/**
 * Validates the player's move into a new room. Before entering the requested rooms, the player can be attacked by random kidnappers or intercepted by various NPC types
 * @param {RoomName | "Trouble"} RoomName - Name of the room the player is heading to
 * @returns {void} - Nothing
 */
function MainHallWalk(RoomName) {

	// Each time the player travels from room to room, the odds raises for a random event
	if ((Math.random() * 100 < MainHallRandomEventOdds) || (RoomName == "Trouble")) {

		// Some circumstantial events have better odds of happening (player is club slave or escaped patient)
		MainHallRandomEventOdds = 0;
		const PlayerClubSlave = (ManagementIsClubSlave()) ? (Math.random() * 3) : 0;
		const PlayerEscapedAsylum = (AsylumHasEscaped() && (CheatFactor("BlockRandomKidnap", 0) == 1)) ? (Math.random() * 3) : 0;
		const MeetEscapedPatient = ((ReputationGet("Asylum") > 0) && !Player.IsRestrained() && AsylumEntranceIsWearingNurseClothes()) ? (Math.random() * 2) : 0;
		const MeetKidnapper = ((ReputationGet("Kidnap") > 0) && !KidnapLeagueBountyState && (CheatFactor("BlockRandomKidnap", 0) == 1)) ? Math.random() : 0;
		const MeetClubSlave = Math.random();
		const MeetPolice = (LogQuery("Joined", "BadGirl")) ? (Math.random() * PrisonWantedPlayer()) : 0;
		const PandoraRevenge = (SkillGetLevel(Player, "Infiltration") >= 3) ? Math.random() * (SkillGetLevel(Player, "Infiltration") / 7) : 0;
		const MeetNPCOwner = ((Player.IsOwned() === "npc") && PrivateOwnerInRoom()) ? Math.random() : 0;

		// Starts the event with the highest value (picked at random)
		if ((MeetNPCOwner > PandoraRevenge) && (MeetNPCOwner > MeetPolice) && (MeetNPCOwner > PlayerClubSlave) && (MeetNPCOwner > PlayerEscapedAsylum) && (MeetNPCOwner > MeetEscapedPatient) && (MeetNPCOwner > MeetKidnapper) && (MeetNPCOwner > MeetClubSlave)) PrivateOwnerInMainHall();
		else if ((PandoraRevenge > MeetPolice) && (PandoraRevenge > PlayerClubSlave) && (PandoraRevenge > PlayerEscapedAsylum) && (PandoraRevenge > MeetEscapedPatient) && (PandoraRevenge > MeetKidnapper) && (PandoraRevenge > MeetClubSlave)) InfiltrationStartKidnapping();
		else if ((MeetPolice > PlayerClubSlave) && (MeetPolice > PlayerEscapedAsylum) && (MeetPolice > MeetEscapedPatient) && (MeetPolice > MeetKidnapper) && (MeetPolice > MeetClubSlave)) CommonPromiseCatch(PrisonMeetPoliceIntro("MainHall"));
		else if ((PlayerClubSlave > PlayerEscapedAsylum) && (PlayerClubSlave > MeetEscapedPatient) && (PlayerClubSlave > MeetKidnapper) && (PlayerClubSlave > MeetClubSlave)) ManagementClubSlaveRandomIntro();
		else if ((PlayerEscapedAsylum > MeetEscapedPatient) && (PlayerEscapedAsylum > MeetKidnapper) && (PlayerEscapedAsylum > MeetClubSlave)) AsylumEntranceNurseCatchEscapedPlayer();
		else if ((MeetEscapedPatient > MeetKidnapper) && (MeetEscapedPatient > MeetClubSlave)) AsylumEntranceEscapedPatientMeet();
		else if (MeetKidnapper > MeetClubSlave) CommonPromiseCatch(KidnapLeagueRandomIntro());
		else ManagementFindClubSlaveRandomIntro();

	} else {

		// Each time the player travels, the odds get better for a random event
		MainHallRandomEventOdds = MainHallRandomEventOdds + 2;
		if (ManagementIsClubSlave()) MainHallRandomEventOdds = MainHallRandomEventOdds + 4;
		if (KidnapLeagueBountyState && KidnapLeagueBountyState.Location === RoomName && KidnapLeagueBountyState.Victory === undefined && Player.CanInteract() && (ReputationGet("Kidnap") > 0)) {
			KidnapLeagueBountyStart();
		} else {
			CommonSetScreen(.../** @type {ScreenSpecifier} */(["Room", RoomName]));
		}

	}

}

/**
 * Handles clicks in the main hall screen
 * @returns {void} - Nothing
 */
function MainHallClick() {
	if (MouseIn(750, 0, 500, 1000)) {
		CharacterSetCurrent(Player);
		MainHall.syncUiVisibility();
	}
}

/**
 * Positions the main hall DOM overlay
 * @returns {void} - Nothing
 */
function MainHallResize() {
	ElementPositionFixed(MainHall.ids.screen, 0, 0, 2000, 1000);
}

/**
 * Removes the main hall DOM overlay
 * @returns {void} - Nothing
 */
function MainHallUnload() {
	ElementRemove(MainHall.ids.screen);
}

/**
 * Triggered when the player chooses to open changelog.
 */
function MainHallOpenChangelog() {
	window.open("./changelog.html", "_blank");
	DialogLeave();
}

/**
 * Triggered when the player asks for release, the player is freed from restraints and any combo locks
 * @returns {void} - Nothing
 */
function MainHallMaidReleasePlayer() {
	if (MainHallMaid.CanInteract()) {
		for (const dialog of MainHallMaid.Dialog)
			if (dialog.Stage == "0" && dialog.Option === null)
				dialog.Result = DialogFind(MainHallMaid, "AlreadyReleased");
		CharacterRelease(Player);
		for (const lock of MainHallStrongLocks)
			CharacterReleaseFromLock(Player, lock);
		if (LogQuery("MaidsDisabled", "Maid"))
			LogDelete("MaidsDisabled", "Maid");
		MainHallMaid.Stage = "10";
	} else MainHallMaid.CurrentDialog = DialogFind(MainHallMaid, "CannotRelease");
}

/**
 * Triggered when the maid is angry at the player, she might gag or tie her up if the player is not dominant or not a head maid
 * @returns {void} - Nothing
 */
function MainHallMaidAngry() {
	if ((ReputationGet("Dominant") < 30) && !DialogIsHeadMaid()) {
		for (const dialog of MainHallMaid.Dialog)
			if (dialog.Stage == "PlayerGagged" && dialog.Option === null)
				dialog.Result = DialogFind(MainHallMaid, "LearnedLesson");
		ReputationProgress("Dominant", 1);
		InventoryWearRandom(Player, "ItemMouth");
		if (Player.CanInteract()) {
			InventoryWear(Player, "LeatherArmbinder", "ItemArms");
			MainHallMaid.CurrentDialog = DialogFind(MainHallMaid, "TeachLesson");
		}
	} else MainHallMaid.CurrentDialog = DialogFind(MainHallMaid, "Cower");
}

/**
 * Triggered when the maid is tricked into releasing Sarah
 * @returns {void} - Nothing
 */
function MainHallFreeSarah() {
	ReputationProgress("Dominant", -4);
	SarahUnlock();
	DialogLeave();
}

/**
 * Triggered when the player calls the maids from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroom() {
	MainHallBeingPunished = true;
	MainHallMaid.Stage = "1100";
	CharacterRelease(MainHallMaid);
	CharacterSetCurrent(MainHallMaid);
	if (ReputationGet("Dominant") > 10) ReputationProgress("Dominant", -10);
	if (ReputationGet("Dominant") < -10) ReputationProgress("Dominant", 10);
}

/**
 * Triggered when the maid unlocks the player from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroomStartPunishment() {
	CharacterRelease(Player);
	CharacterNaked(Player);

	// Apply one of several preset restraints
	// Also  apply timer locks to everything
	const I = Math.floor(Math.random() * MainHallPunishmentList.length);
	MainHallPunishmentChoice = I;
}

/**
 * Triggered when the maid unlocks the player from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroomInsertToy() {
	const choice = MainHallPunishmentList[MainHallPunishmentChoice];
	// We might lock in a toy under the chastity
	if (choice.ItemVulva && InventoryGet(Player, "ItemVulva") == null) {
		const item = InventoryWear(Player, choice.ItemVulva, "ItemVulva");
		if (item) {
			VibratorModeSetOptionByName(Player, item, VibratorMode.MEDIUM);
		}
	}
	CharacterRefresh(Player);
}

/**
 * Triggered when the maid unlocks the player from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroomApplyChastity() {
	const choice = MainHallPunishmentList[MainHallPunishmentChoice];
	if (choice.ItemPelvis && InventoryGet(Player, "ItemPelvis") == null) {
		InventoryWear(Player, choice.ItemPelvis, "ItemPelvis", "Default", Math.floor(Math.random()*10));
	}
	if (choice.ItemBreast && InventoryGet(Player, "ItemBreast") == null) {
		InventoryWear(Player, choice.ItemBreast, "ItemBreast", "Default", Math.floor(Math.random()*10));
	}

	CharacterRefresh(Player);
}


/**
 * Triggered when the maid unlocks the player from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroomLockChastity() {
	const I = MainHallPunishmentChoice;
	if (MainHallPunishmentList[I].ItemPelvis && InventoryGet(Player, "ItemPelvis") == null) {
		InventoryLock(Player, "ItemPelvis", "TimerPadlock", MainHallMaid);
	}
	if (MainHallPunishmentList[I].ItemBreast && InventoryGet(Player, "ItemBreast") == null) {
		InventoryLock(Player, "ItemBreast", "TimerPadlock", MainHallMaid);
	}

	CharacterRefresh(Player);
}

/**
 * Triggered when the maid unlocks the player from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroomGag() {
	const choice = MainHallPunishmentList[MainHallPunishmentChoice];

	if (choice.ItemMouth) {
		InventoryWear(Player, choice.ItemMouth, "ItemMouth", "Default", Math.floor(Math.random()*10));
		InventoryLock(Player, "ItemMouth", "TimerPadlock", MainHallMaid);
	}
	CharacterRefresh(Player);
}

/**
 * Triggered when the maid unlocks the player from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroomArms() {
	const choice = MainHallPunishmentList[MainHallPunishmentChoice];
	if (MainHallPunishmentChoice == 0) {
		// We do rope bondage, excluding the feet, but with a ballgag

		MainHallRopeColor = "#F49EFF";
		const roperand = Math.random();
		if (roperand > 0.33) // Random chance of different color
			MainHallRopeColor = "#FF0000";
		else if (roperand > 0.67)
			MainHallRopeColor = "Default";

		// Wears more item with higher levels
		const item = InventoryWear(Player, "HempRope", "ItemArms", MainHallRopeColor, Math.floor(Math.random()*10));
		if (item && Math.random() > 0.5) {
			// Random chance of wrist elbow tie instead of boxtie
			TypedItemSetOptionByName(Player, item, "WristElbowHarnessTie");
		}
	} else if (choice.ItemArms) {
		/** @type {BCColor} */
		let ArmsColor = "Default";
		if (choice.ItemArms === "LatexBoxtieLeotard" || choice.ItemArms === "SeamlessStraitDress" ) {
			ArmsColor = "#252525";
		}
		InventoryWear(Player, choice.ItemArms, "ItemArms", ArmsColor, Math.floor(Math.random()*10));
		InventoryLock(Player, "ItemArms", "TimerPadlock", MainHallMaid);
	}


	if (choice.ItemHands && Math.random() > 0.33) {
		InventoryWear(Player, choice.ItemHands, "ItemHands", "Default", Math.floor(Math.random()*10));
		InventoryLock(Player, "ItemHands", "TimerPadlock", MainHallMaid);
	}
	CharacterRefresh(Player);
}

/**
 * Triggered when the maid unlocks the player from a chat room
 * @returns {void} - Nothing
 */
function MainHallPunishFromChatroomRest() {
	const I = MainHallPunishmentChoice;

	if (I == 0) {
		// We do rope bondage, excluding the feet, but with a ballgag
		InventoryWear(Player, "HempRope", "ItemLegs", MainHallRopeColor, Math.floor(Math.random()*10));
	} else {
		if (MainHallPunishmentList[I].ItemLegs) {
			InventoryWear(Player, MainHallPunishmentList[I].ItemLegs, "ItemLegs", "Default", Math.floor(Math.random()*10));
			InventoryLock(Player, "ItemLegs", "TimerPadlock", MainHallMaid);
		}
		if (MainHallPunishmentList[I].ItemFeet) {
			InventoryWear(Player, MainHallPunishmentList[I].ItemFeet, "ItemFeet", "Default", Math.floor(Math.random()*10));
			InventoryLock(Player, "ItemFeet", "TimerPadlock", MainHallMaid);
		}
		if (MainHallPunishmentList[I].ItemHead && Math.random() > 0.33) {
			InventoryWear(Player, MainHallPunishmentList[I].ItemHead, "ItemHead", "Default", Math.floor(Math.random()*10));
			InventoryLock(Player, "ItemHead", "TimerPadlock", MainHallMaid);
		}
		if (MainHallPunishmentList[I].ItemBoots && Math.random() > 0.33) {
			InventoryWear(Player, MainHallPunishmentList[I].ItemBoots, "ItemBoots", "Default", Math.floor(Math.random()*10));
			InventoryLock(Player, "ItemBoots", "TimerPadlock", MainHallMaid);
		}
	}

	CharacterRefresh(Player);

	MainHallBeingPunished = false;
	ChatRoomSetLastChatRoom(null);
}



/**
 * Triggered when the maid unlocks the player from an owner
 * @returns {void} - Nothing
 */
function MainHallMaidShamePlayer() {
	CharacterRelease(Player);
	MainHallMaidPunishmentPlayer();
}

/**
 * Triggered when the maid resets the slave collar to default. The player is punished after.
 * @returns {void} - Nothing
 */
function MainHallMaidChangeCollarPlayer() {
	for (const appearance of Player.Appearance)
		if (appearance.Asset.Name == "SlaveCollar") {
			appearance.Property = CommonCloneDeep(InventoryItemNeckSlaveCollarTypes[0].Property);
			appearance.Color = [...appearance.Asset.DefaultColor];
		}
	MainHallMaidPunishmentPlayer();
}

/**
 * Triggered when the maid punishes the player. The player is stripped and loses dominant/submissive reputation.
 * @returns {void} - Nothing
 */
function MainHallMaidPunishmentPlayer() {
	CharacterNaked(Player);
	LogAdd("BlockChange","Rule", CurrentTime + MS_PER_HOUR);
	if (ReputationGet("Dominant") > 10) ReputationProgress("Dominant", -10);
	if (ReputationGet("Dominant") < -10) ReputationProgress("Dominant", 10);
}

/**
 * Triggered when the maid catches the club slave player with clothes. The player is stripped and the timer is restarted.
 * @returns {void} - Nothing
 */
function MainHallResetClubSlave() {
	CharacterNaked(Player);
	LogAdd("ClubSlave", "Management", CurrentTime + MS_PER_HOUR);
	LogAdd("BlockChange", "Rule", CurrentTime + MS_PER_HOUR);
	TitleSet("ClubSlave");
}

/**
 * Triggered when the player needs to be brought to the club management room to be expelled
 * @returns {Promise<void>} - Nothing
 */
async function MainHallMistressExpulsion() {
	await CommonSetScreen("Room", "Management");
	ManagementMistress.Stage = "500";
	ManagementMistress.CurrentDialog = DialogFind(MainHallMaid, "MistressExpulsion");
	CharacterSetCurrent(ManagementMistress);
}

/**
 * Sets the maid dialog stage to the introduction for new players
 * @returns {void} - Nothing
 */
function MainHallMaidIntroduction() {
	if (!LogQuery("IntroductionDone", "MainHall") && Player.CanTalk()) {
		MainHallMaid.Stage = "1000";
		MainHallMaid.CurrentDialog = DialogFindPlayer("IntroductionMaidGreetings");
		CharacterSetCurrent(MainHallMaid);
	}
}

/**
 * Flags the introduction as done
 * @returns {void} - Nothing
 */
function MainHallMaidIntroductionDone() {
	LogAdd("IntroductionDone", "MainHall");
}

/**
 * @param {number} minutes
 */
function MainHallSetMaidsDisabled(minutes) {
	const millis = minutes * MS_PER_MIN;
	LogAdd("MaidsDisabled", "Maid", CurrentTime + millis);
}

function MainHallMoveToChatSelect() {
	CommonSetScreen("Online", "ChatSelect");
}
