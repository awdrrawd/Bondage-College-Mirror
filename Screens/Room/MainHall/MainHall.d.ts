interface MainHallButton {
	label: Thunk<string>;
	icon: string;
	callback: () => void;
	predicate?: () => boolean;
	group: "left" | "right" | "footer";
}
