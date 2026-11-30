import { Game } from "./Utils";

beforeAll(async () => {
	await Game.loadAll();
});

/** Create a player character with its settings uninitialized, as `CharacterCreatePlayer` does */
function createPlayer(): PlayerCharacter {
	const C = Game.CharacterCreate("Female3DCG", Game.CharacterType.PLAYER, "") as PlayerCharacter;
	C.AccountName = C.Name = "Test123";
	return C;
}

describe("PreferenceInitPlayer", () => {
	/** @type {jest.SpyInstance} */
	let queueData: jest.SpyInstance;

	beforeEach(() => {
		queueData = jest.spyOn(Game.ServerAccountUpdate, "QueueData").mockImplementation(() => undefined);
	});

	afterEach(() => {
		queueData.mockRestore();
	});

	it("queues the validated value rather than the raw payload", () => {
		const C = createPlayer();
		const data = { GameplaySettings: { ShowNameInTitle: "yes" } };

		Game.PreferenceInitPlayer(C, data);

		expect(queueData).toHaveBeenCalledTimes(1);
		const update = queueData.mock.calls[0][0];
		expect(update.GameplaySettings.ShowNameInTitle).toBe(true);
		expect(data.GameplaySettings.ShowNameInTitle).toBe("yes");
	});

	it("queues the defaults for settings missing from the payload", () => {
		const C = createPlayer();

		Game.PreferenceInitPlayer(C, { GameplaySettings: {} });

		const update = queueData.mock.calls[0][0];
		expect(update.GameplaySettings).toEqual(C.GameplaySettings);
		expect(update.GameplaySettings.EnableSafeword).toBe(true);
		expect(update.GameplaySettings.ShowNameInTitle).toBe(true);
	});

	it("queues the difficulty overrides", () => {
		const C = createPlayer();
		C.Difficulty = { Level: 2 }; // Difficulty.HARDCORE
		const data = {
			GameplaySettings: {
				EnableSafeword: true,
				DisableAutoMaid: false,
				OfflineLockedRestrained: false,
			},
		};

		Game.PreferenceInitPlayer(C, data);

		const update = queueData.mock.calls[0][0];
		expect(update.GameplaySettings).toEqual(C.GameplaySettings);
		expect(update.GameplaySettings.EnableSafeword).toBe(false);
		expect(update.GameplaySettings.DisableAutoMaid).toBe(true);
		expect(update.GameplaySettings.OfflineLockedRestrained).toBe(true);
	});

	it("queues the roleplay restrictions that regular difficulty forces off", () => {
		const C = createPlayer();
		const data = { RestrictionSettings: { BypassStruggle: true, SlowImmunity: true, BypassNPCPunishments: true, NoSpeechGarble: true } };

		Game.PreferenceInitPlayer(C, data);

		const update = queueData.mock.calls[0][0];
		expect(update.RestrictionSettings).toEqual({
			BypassStruggle: false,
			SlowImmunity: false,
			BypassNPCPunishments: false,
			NoSpeechGarble: false,
		});
	});

	it("does not queue anything when the payload is already valid", () => {
		// First run to obtain a fully validated payload
		const reference = createPlayer();
		Game.PreferenceInitPlayer(reference, {});
		queueData.mockClear();

		const data = {
			ArousalSettings: reference.ArousalSettings,
			AudioSettings: reference.AudioSettings,
			ChatSettings: reference.ChatSettings,
			GameplaySettings: reference.GameplaySettings,
			GenderSettings: reference.GenderSettings,
			GraphicsSettings: reference.GraphicsSettings,
			ImmersionSettings: reference.ImmersionSettings,
			LabelColor: reference.LabelColor,
			NotificationSettings: reference.NotificationSettings,
			OnlineSettings: reference.OnlineSettings,
			OnlineSharedSettings: reference.OnlineSharedSettings,
			RestrictionSettings: reference.RestrictionSettings,
			VisualSettings: reference.VisualSettings,
		};

		Game.PreferenceInitPlayer(createPlayer(), data);

		expect(queueData).not.toHaveBeenCalled();
	});
});
