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

Game.load("../Screens/Online/ChatRoom/ChatRoom.js");
Game.load("../Scripts/Common.js");
Game.load("../Scripts/Drawing.js"); // DrawingResizeMode
Game.load("../Scripts/Server.js"); // ServerCharacterNameRegex, ServerCharacterNicknameRegex

function mockCharacter(memberNumber: number, name: string, nickname?: string): Character {
	if (!Number.isInteger(memberNumber) || memberNumber < 0) {
		throw new Error(`Invalid member number: ${memberNumber}`);
	}
	if (!Game.ServerCharacterNameRegex.test(name)) {
		throw new Error(`Invalid character name: ${JSON.stringify(name)}`);
	}
	if (nickname !== undefined && !Game.ServerCharacterNicknameRegex.test(nickname)) {
		throw new Error(`Invalid nickname: ${JSON.stringify(nickname)}`);
	}
	const character = { MemberNumber: memberNumber, Name: name } as Character;
	if (nickname !== undefined) character.Nickname = nickname;
	return character;
}

describe("ChatRoomGetCharacter", () => {
	let zoe: Character;
	let amy: Character;
	let sam: Character;

	beforeEach(() => {
		zoe = mockCharacter(10, "Zoe", "Z");
		amy = mockCharacter(20, "Amy");
		sam = mockCharacter(30, "Sam", "Sammy");
		Game.ChatRoomCharacter = [zoe, amy, sam];
	});

	describe("member number", () => {
		it("returns the character for a numeric member number", () => {
			expect(Game.ChatRoomGetCharacter(10)).toBe(zoe);
			expect(Game.ChatRoomGetCharacter(20)).toBe(amy);
		});

		it("returns the character for an integer string", () => {
			expect(Game.ChatRoomGetCharacter("10")).toBe(zoe);
			expect(Game.ChatRoomGetCharacter("30")).toBe(sam);
		});

		it("returns the character for member number 0", () => {
			const nia = mockCharacter(0, "Nia");
			Game.ChatRoomCharacter = [nia];
			expect(Game.ChatRoomGetCharacter(0)).toBe(nia);
			expect(Game.ChatRoomGetCharacter("0")).toBe(nia);
		});

		it("prefers a member number over a nickname that is the same digits", () => {
			const nia = mockCharacter(99, "Nia", "10");
			Game.ChatRoomCharacter = [nia, zoe];
			expect(Game.ChatRoomGetCharacter(10)).toBe(zoe);
			expect(Game.ChatRoomGetCharacter("10")).toBe(zoe);
		});

		it("returns null when that member number is absent, even if a nickname is those digits", () => {
			const nia = mockCharacter(99, "Nia", "10");
			Game.ChatRoomCharacter = [nia];
			expect(Game.ChatRoomGetCharacter(10)).toBeNull();
			expect(Game.ChatRoomGetCharacter("10")).toBeNull();
		});
	});

	describe("name and nickname", () => {
		it("returns the character for a case-insensitive name", () => {
			expect(Game.ChatRoomGetCharacter("Zoe")).toBe(zoe);
			expect(Game.ChatRoomGetCharacter("zoe")).toBe(zoe);
			expect(Game.ChatRoomGetCharacter("ZOE")).toBe(zoe);
		});

		it("returns the character for a case-insensitive nickname", () => {
			expect(Game.ChatRoomGetCharacter("Sammy")).toBe(sam);
			expect(Game.ChatRoomGetCharacter("sammy")).toBe(sam);
			expect(Game.ChatRoomGetCharacter("SAMMY")).toBe(sam);
		});

		it("matches a name that contains a space", () => {
			const ann = mockCharacter(4, "Ann Marie");
			Game.ChatRoomCharacter = [ann];
			expect(Game.ChatRoomGetCharacter("ann marie")).toBe(ann);
			expect(Game.ChatRoomGetCharacter("ANN MARIE")).toBe(ann);
		});

		it("matches an accented nickname, ignoring case", () => {
			const marie = mockCharacter(4, "Marie", "Élodie");
			Game.ChatRoomCharacter = [marie];
			expect(Game.ChatRoomGetCharacter("élodie")).toBe(marie);
			expect(Game.ChatRoomGetCharacter("ÉLODIE")).toBe(marie);
		});

		it("matches by name when the character has no nickname", () => {
			expect(Game.ChatRoomGetCharacter("Amy")).toBe(amy);
			expect(Game.ChatRoomGetCharacter("amy")).toBe(amy);
		});

		it("returns one character when both their name and nickname match", () => {
			const alex = mockCharacter(1, "Alex", "alex");
			Game.ChatRoomCharacter = [alex, amy];
			expect(Game.ChatRoomGetCharacter("Alex")).toBe(alex);
		});

		it("returns a later character when they are the only name or nickname match", () => {
			expect(Game.ChatRoomGetCharacter("Sam")).toBe(sam);
			expect(Game.ChatRoomGetCharacter("Z")).toBe(zoe);
		});

		it("matches a nickname that contains digits", () => {
			const blair = mockCharacter(1, "Blair", "Ace2");
			Game.ChatRoomCharacter = [amy, blair];
			expect(Game.ChatRoomGetCharacter("Ace2")).toBe(blair);
			expect(Game.ChatRoomGetCharacter("ace2")).toBe(blair);
		});

		it("returns null when the name or nickname is only a partial match or has extra whitespace", () => {
			expect(Game.ChatRoomGetCharacter("Zo")).toBeNull();
			expect(Game.ChatRoomGetCharacter("Zoe ")).toBeNull();
			expect(Game.ChatRoomGetCharacter(" Zoe")).toBeNull();
			expect(Game.ChatRoomGetCharacter("Samm")).toBeNull();
			expect(Game.ChatRoomGetCharacter("Sammy ")).toBeNull();
		});

		it("returns null when no name or nickname matches", () => {
			expect(Game.ChatRoomGetCharacter("Nobody")).toBeNull();
			expect(Game.ChatRoomGetCharacter("")).toBeNull();
		});

		it("returns null when two characters share a name, ignoring case", () => {
			Game.ChatRoomCharacter = [
				mockCharacter(1, "Alex"),
				mockCharacter(2, "alex"),
			];
			expect(Game.ChatRoomGetCharacter("ALEX")).toBeNull();
		});

		it("returns null when two characters share a nickname", () => {
			Game.ChatRoomCharacter = [
				mockCharacter(1, "Alex", "Ace"),
				mockCharacter(2, "Blair", "ace"),
			];
			expect(Game.ChatRoomGetCharacter("Ace")).toBeNull();
		});

		it("returns null when one character's name matches another's nickname", () => {
			Game.ChatRoomCharacter = [
				mockCharacter(1, "Alex", "Sam"),
				mockCharacter(2, "Sam"),
			];
			expect(Game.ChatRoomGetCharacter("sam")).toBeNull();
		});
	});

	describe("missing character", () => {
		it("returns null from an empty room for either kind of spec", () => {
			Game.ChatRoomCharacter = [];
			expect(Game.ChatRoomGetCharacter(10)).toBeNull();
			expect(Game.ChatRoomGetCharacter("Zoe")).toBeNull();
		});

		it.each([
			["null", null],
			["undefined", undefined],
			["a boolean", true],
			["an object", {}],
			["NaN", Number.NaN],
			["Infinity", Number.POSITIVE_INFINITY],
		])("returns null for %s", (_label, spec) => {
			expect(Game.ChatRoomGetCharacter(spec)).toBeNull();
		});
	});
});
