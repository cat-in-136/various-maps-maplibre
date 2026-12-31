import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGsiDemProtocolAction } from './maplibre-gsi-dem-protocol';

type Pixel = [number, number, number, number];

function expectedBytes([r, g, b, a]: Pixel): number[] {
	const x = (r << 16) + (g << 8) + b;
	const h = x < 1 << 23 ? x : x === 1 << 23 ? 0 : x - (1 << 24);
	const terrainRGB = (h + 1000000) / 10;
	return [(terrainRGB >> 16) & 0xff, (terrainRGB >> 8) & 0xff, terrainRGB & 0xff, a];
}

function stubCanvas(pixels: Pixel[]) {
	const source = new Uint8ClampedArray(pixels.flat());
	let output: Uint8ClampedArray | undefined;
	const context = {
		drawImage: vi.fn(),
		getImageData: vi.fn(() => ({
			data: source,
			width: 1,
			height: pixels.length
		})),
		putImageData: vi.fn((imageData: { data: Uint8ClampedArray }) => {
			output = new Uint8ClampedArray(imageData.data);
		})
	};
	const canvas = {
		width: 1,
		height: pixels.length,
		getContext: vi.fn(() => context),
		toBlob: vi.fn((callback: BlobCallback, type?: string) => {
			callback(new Blob([new Uint8Array(output ?? new Uint8Array())], { type }));
		})
	};

	vi.stubGlobal('document', { createElement: vi.fn(() => canvas) });
	vi.stubGlobal(
		'createImageBitmap',
		vi.fn(async () => ({ width: 1, height: pixels.length }))
	);
	vi.stubGlobal('navigator', { userAgent: 'vitest' });
	return { context, canvas };
}

async function runAction(pixels: Pixel[], status = 200) {
	stubCanvas(pixels);
	const response = new Response(new Blob([new Uint8Array([123])]), { status });
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => response)
	);
	const action = getGsiDemProtocolAction('gsidem');
	const result = await action(
		{ url: 'gsidem://https://example.test/tile.png' } as never,
		new AbortController()
	);
	return { result, fetchMock: vi.mocked(fetch) };
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('GSI DEM protocol', () => {
	it('decodes positive, missing and boundary pixel values into Terrain-RGB', async () => {
		const pixels: Pixel[] = [
			[0, 0, 0, 255],
			[0, 0, 1, 255],
			[0x80, 0, 0, 255],
			[0x7f, 0xff, 0xff, 255],
			[0xff, 0xff, 0xff, 255]
		];

		const { result } = await runAction(pixels);
		const data = new Uint8Array(result.data as ArrayBuffer);

		expect([...data]).toEqual(pixels.flatMap(expectedBytes));
		expect([...data.slice(4, 7)]).toEqual([...data.slice(0, 3)]);
		expect([...data.slice(12, 15)]).not.toEqual([...data.slice(0, 3)]);
	});

	it('returns null data for a failed tile request', async () => {
		const { result } = await runAction([[0, 0, 0, 255]], 404);
		expect(result).toEqual({ data: null });
	});

	it('rejects a URL with a different protocol', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		const action = getGsiDemProtocolAction('gsidem');

		await expect(
			action({ url: 'other://https://example.test/tile.png' } as never, new AbortController())
		).rejects.toThrow('Tile URL must be starts with gsidem://');
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
