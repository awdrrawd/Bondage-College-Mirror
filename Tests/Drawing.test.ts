import { Game } from "./Utils";

Game.load("../Scripts/Common.js");
Game.load("../Scripts/CommonDraw.js");

const layerTransforms: DrawTransforms = { TranslationX: 10, TranslationY: 20, ScaleX: 1.5, ScaleY: 0.5, Rotation: 45 };
const customTransforms: DrawTransforms = { TranslationX: -3, TranslationY: 7, ScaleX: 1, ScaleY: 1, Rotation: 0 };
const img = { width: 50, height: 50 } as HTMLCanvasElement;

/**
 * Wraps a mock draw callback with the given layer transforms
 * @param transforms - The layer's transformations
 * @returns The mock callback and the wrapped callback
 */
function wrapDrawCanvas(transforms: DrawTransforms) {
	const drawCanvas = jest.fn<void, Parameters<DrawCanvasCallback>>();
	const wrapped: DrawCanvasCallback = Game.CommonDrawWithLayerTransforms(drawCanvas, transforms);
	return { drawCanvas, wrapped };
}

describe("CommonDrawWithLayerTransforms", () => {
	it("should move the drawing by the layer's translation and pass the layer's transforms on", () => {
		const { drawCanvas, wrapped } = wrapDrawCanvas(layerTransforms);
		wrapped(img, 100, 200);
		expect(drawCanvas).toHaveBeenCalledTimes(1);
		expect(drawCanvas).toHaveBeenCalledWith(img, 110, 220, undefined, undefined, layerTransforms);
	});

	it("should use custom transforms instead of the layer's ones, not on top of them", () => {
		const { drawCanvas, wrapped } = wrapDrawCanvas(layerTransforms);
		wrapped(img, 100, 200, undefined, undefined, customTransforms);
		expect(drawCanvas).toHaveBeenCalledWith(img, 97, 207, undefined, undefined, customTransforms);
	});

	it("should pass the alpha masks and mask layers through unchanged", () => {
		const { drawCanvas, wrapped } = wrapDrawCanvas(layerTransforms);
		const alphaMasks: RectTuple[] = [[0, 0, 10, 10]];
		const maskLayers = [] as TextureAlphaMask[];
		wrapped(img, 0, 0, alphaMasks, maskLayers);
		expect(drawCanvas).toHaveBeenCalledWith(img, 10, 20, alphaMasks, maskLayers, layerTransforms);
	});
});
