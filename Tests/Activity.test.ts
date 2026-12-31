import { Game, character } from "./Utils";

import fs from "fs";

import _testParam from "./Activity.json";

type TestItem = { group: AssetGroupName, asset: AssetName, type?: TypeRecord };
const testParam = _testParam as Record<
	keyof typeof _testParam,
	{
		singleItem: (TestItem & { validTarget: ("self" | "other")[] })[],
		multiItem: { name: string, wornItems: TestItem[], resolvedActivityItem: Record<"self" | "other", null | TestItem> }[],
	}
>;

let char: Character;
let player: PlayerCharacter;

beforeAll(async () => {
	await Game.loadAll();
	// Disable screen-specific activity restrictions
	Game.ActivityAllowed = () => true;
	Game.CharacterHasArousalEnabled = () => true;
	char = character.create("sourceChar");
	player = Game.Player;
	player.Type = "player";
	Game.PreferenceInit(char);
});

beforeEach(() => {
	character.appearanceReset(char);
	character.appearanceReset(player);
});

const siblingPrereqs: ActivityPrerequisite[] = ["Sisters", "Brothers", "SiblingsWithDifferentGender", "SiblingsNeutral"];
const allPronouns: CharacterPronouns[] = ["SheHer", "HeHim", "TheyThem", "ItIt"];

function withPronouns(name: string, pronouns: CharacterPronouns, siblings: boolean): Character {
	const C = character.create(name);
	Game.InventoryWear(C, pronouns, "Pronouns");
	C.IsSiblingOfCharacter = () => siblings;
	return C;
}

function passing(acting: Character, acted: Character): ActivityPrerequisite[] {
	const group = Game.AssetGroupGet("Female3DCG", "ItemArms");
	return siblingPrereqs.filter((prereq) => Game.ActivityCheckPrerequisite(prereq, acting, acted, group));
}

describe("ActivityCheckPrerequisite sibling activities", () => {
	it.each([
		["SheHer", "SheHer", "Sisters"],
		["HeHim", "HeHim", "Brothers"],
		["SheHer", "HeHim", "SiblingsWithDifferentGender"],
		["HeHim", "SheHer", "SiblingsWithDifferentGender"],
		["TheyThem", "SheHer", "SiblingsNeutral"],
		["HeHim", "ItIt", "SiblingsNeutral"],
		["TheyThem", "TheyThem", "SiblingsNeutral"],
	] as const)("%s and %s siblings get only %s", (a, b, expected) => {
		expect(passing(withPronouns("A", a, true), withPronouns("B", b, true))).toEqual([expected]);
	});

	it("every pronoun pair of siblings gets exactly one", () => {
		for (const a of allPronouns) {
			for (const b of allPronouns) {
				expect(passing(withPronouns("A", a, true), withPronouns("B", b, true))).toHaveLength(1);
			}
		}
	});

	it("non-siblings get none", () => {
		for (const a of allPronouns) {
			for (const b of allPronouns) {
				expect(passing(withPronouns("A", a, false), withPronouns("B", b, false))).toEqual([]);
			}
		}
	});
});

describe("ActivityAllowedForGroup Needs-GagItem activities", () => {
	const targetSelfActivities: ActivityName[] = [
		"MoanGag",
		"MoanGagTalk",
		"MoanGagWhimper",
		"MoanGagGroan",
		"MoanGagAngry",
		"MoanGagGiggle",
	];

	const targetActivities: ActivityName[] = [
		"GagKiss",
	];

	const singleParam = testParam.needsGagItem.singleItem.flatMap(entry => [
		{ ...entry, name: `TargetSelf - ${entry.group}/${entry.asset}`, target: "self" as const },
		{ ...entry, name: `Target - ${entry.group}/${entry.asset}`, target: "other" as const }
	]);
	it.each(singleParam)("$name", ({ name, group, asset, type, target, validTarget }) => {
		const targetChar = target === "self" ? player : char;
		const item = character.inventoryWear(targetChar, { Group: group, Name: asset }, { refresh: type === undefined });
		if (type !== undefined) {
			Game.ExtendedItemSetOptionByRecord(targetChar, item, type, { refresh: true });
		}

		const refActivityNames = target === "self" ? targetSelfActivities : targetActivities;
		const activities: ActivityName[] = Game.ActivityAllowedForGroup(targetChar, "ItemMouth").map((i: ItemActivity) => i.Activity.Name);
		if (validTarget.includes(target)) {
			expect(activities).toEqual(expect.arrayContaining(refActivityNames));
		} else {
			expect(activities).not.toEqual(expect.arrayContaining(refActivityNames));
		}
	});

	const multiParam = testParam.needsGagItem.multiItem.flatMap(entry => [
		{ ...entry, name: `TargetSelf - ${entry.name}`, ref: entry.resolvedActivityItem.self, target: "self" as const },
		{ ...entry, name: `Target - ${entry.name}`, ref: entry.resolvedActivityItem.other, target: "other" as const }
	]);
	it.each(multiParam)("Multi item resolving - $name", ({ name, wornItems, ref, target }) => {
		const targetChar = target === "self" ? player : char;
		for (const { asset, group, type } of wornItems) {
			const item = character.inventoryWear(targetChar, { Group: group, Name: asset });
			if (type !== undefined) {
				Game.ExtendedItemSetOptionByRecord(targetChar, item, type, { refresh: false });
			}
		}
		Game.CharacterRefresh(targetChar);

		const activities: ItemActivity[] = Game.ActivityAllowedForGroup(targetChar, "ItemMouth");
		const activityNames = new Set(activities.map(i => i.Activity.Name));
		const refActivityNames = new Set(target === "self" ? targetSelfActivities : targetActivities);
		const diff = refActivityNames.difference(activityNames);
		if (ref === null) {
			expect(diff).toEqual(refActivityNames);
			return;
		} else {
			expect(diff).toEqual(new Set);
		}

		const invalidActivityItems: Partial<Record<ActivityName, string | TestItem>> = {};
		for (const activityName of refActivityNames) {
			const activity = activities.find(a => a.Activity.Name === activityName);
			if (!activity) {
				invalidActivityItems[activityName] = "missing activity";
			} else if (!activity.Item) {
				invalidActivityItems[activityName] = "missing activity item";
			} else if (activity.Item.Asset.Group.Name !== ref.group || activity.Item.Asset.Name !== ref.asset) {
				invalidActivityItems[activityName] = { group: activity.Item.Asset.Group.Name, asset: activity.Item.Asset.Name };
			}
		}
		expect(invalidActivityItems).toEqual({});
	});
});

describe("ActivityAllowedForGroup ShockItem", () => {
	it("With TriggerShock and remote", () => {
		character.inventoryWear(player, { Group: "ItemNeck", Name: "ShockCollar" });
		character.inventoryWear(player, { Group: "ItemHandheld", Name: "ShockRemote" });
		const activities: ActivityName[] = Game.ActivityAllowedForGroup(player, "ItemNeck").map((i: ItemActivity) => i.Activity.Name);
		expect(activities).toContain("ShockItem");
	});

	it("With TriggerShock and remote (invalid target group)", () => {
		character.inventoryWear(player, { Group: "ItemNeck", Name: "ShockCollar" });
		character.inventoryWear(player, { Group: "ItemHandheld", Name: "ShockRemote" });
		const activities: ActivityName[] = Game.ActivityAllowedForGroup(player, "ItemArms").map((i: ItemActivity) => i.Activity.Name);
		expect(activities).not.toContain("ShockItem");
	});

	it("With TriggerShock and without remote", () => {
		character.inventoryWear(player, { Group: "ItemNeck", Name: "ShockCollar" });
		const activities: ActivityName[] = Game.ActivityAllowedForGroup(player, "ItemNeck").map((i: ItemActivity) => i.Activity.Name);
		expect(activities).not.toContain("ShockItem");
	});

	it("Without TriggerShock and with ShockItem", () => {
		character.inventoryWear(player, { Group: "ItemHandheld", Name: "CattleProd" });
		const activities: ActivityName[] = Game.ActivityAllowedForGroup(player, "ItemArms").map((i: ItemActivity) => i.Activity.Name);
		expect(activities).toContain("ShockItem");
	});

	it("Without TriggerShock and without ShockItem", () => {
		const activities: ActivityName[] = Game.ActivityAllowedForGroup(player, "ItemArms").map((i: ItemActivity) => i.Activity.Name);
		expect(activities).not.toContain("ShockItem");
	});
});

describe("ActivitySetArousalTimer", () => {
	let masturbateHand: Activity;

	beforeAll(() => {
		masturbateHand = Game.AssetGetActivity("Female3DCG", "MasturbateHand");
		Game.PreferenceInit(player);
	});

	beforeEach(() => {
		player.ArousalSettings.Progress = 60;
		player.ArousalSettings.ProgressTimer = 0;
	});

	it("does not cap activities done to the player at 67", () => {
		Game.ActivitySetArousalTimer(player, masturbateHand, "ItemVulva", 25, null);
		expect(player.ArousalSettings.ProgressTimer).toBe(25);
	});

	it("caps the player's arousal at 67 when they do the activity on someone else", () => {
		Game.ActivitySetArousalTimer(player, masturbateHand, "ItemVulva", 25, null, true);
		expect(player.ArousalSettings.ProgressTimer).toBe(7);
	});
});

describe("ActivityFemale3DCG tests", () => {
	it("activity .png files", () => {
		const activities: Activity[] = Game.ActivityFemale3DCG;
		const missingFiles = new Set(
			activities.map(activity => {
				if (
					activity.Prerequisite.some(prereq => prereq.startsWith("Needs-") || prereq.startsWith("TargetNeeds-"))
					&& (activity.ImageType ?? "item") === "item"
				) {
					// Item-based activities use the asset's preview image
					return undefined;
				}
				const filePath = `./Icons/Activity/${activity.ImageName ?? activity.Name}.png`;
				return fs.statSync(filePath, { throwIfNoEntry: false })?.isFile() ? undefined : filePath;
			}).filter(i => {
				return i !== undefined;
			}).sort()
		);
		expect(missingFiles, "Missing activity .png files").toEqual(new Set());
	});

	it("activity icon .png files", () => {
		const activities: Activity[] = Game.ActivityFemale3DCG;
		const missingFiles = new Set(
			activities.flatMap(activity => {
				return (activity.ImageIcons ?? []).map(icon => {
					const filePath = `./Icons/Previews/${icon}`;
					return fs.statSync(filePath, { throwIfNoEntry: false })?.isFile() ? undefined : filePath;
				}).filter(i => {
					return i !== undefined;
				});
			}).sort()
		);
		expect(missingFiles, "Missing activity .png icon files").toEqual(new Set());
	});
});

describe("CharacterItemsForActivity tests", () => {
	const activities:{ name: ActivityName }[] = ([
		"GagItem",
		"MouthBlockedItem",
	] as const).map(name => ({ name }));

	it.each(activities)("with item-level effects - $name", ({ name }) => {
		const item = character.inventoryWear(char, { Group: "ItemMouth", Name: "CupholderGag" }, { refresh: true });
		item.Property.Effect ??= [];

		const activityItems: Item[] = Game.CharacterItemsForActivity(char, name);
		expect(activityItems).toContain(item);
	});

	it.each(activities)("with asset-level effects - $name", ({ name }) => {
		const item = character.inventoryWear(char, { Group: "ItemMouth", Name: "CupholderGag" }, { refresh: true });
		delete item.Property.Effect;

		const activityItems: Item[] = Game.CharacterItemsForActivity(char, name);
		expect(activityItems).toContain(item);
	});
});
