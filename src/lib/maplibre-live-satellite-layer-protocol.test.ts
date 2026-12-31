import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function jsonResponse(body: unknown) {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});
}

function bytesResponse(bytes: number[]) {
	return new Response(new Uint8Array(bytes), { status: 200 });
}

async function loadProtocols() {
	vi.resetModules();
	return import('./maplibre-live-satellite-layer-protocol');
}

beforeEach(() => {
	vi.resetModules();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('JMA live satellite protocol', () => {
	it('fetches the latest nowcast tile using the first target time', async () => {
		const { getJmaLayerProtocolAction } = await loadProtocols();
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.endsWith('/targetTimes_N1.json')) {
				return jsonResponse([{ basetime: '20260101T000000Z', validtime: '20260101T010000Z' }]);
			}
			if (url.endsWith('/5/10/20.png')) return bytesResponse([1, 2, 3]);
			throw new Error(`Unexpected URL: ${url}`);
		});
		vi.stubGlobal('fetch', fetchMock);

		const result = await getJmaLayerProtocolAction('jma')(
			{ url: 'jma://nowc/surf/hrpn/5/10/20.png' } as never,
			new AbortController()
		);

		expect(fetchMock).toHaveBeenNthCalledWith(
			2,
			'https://www.jma.go.jp/bosai/jmatile/data/nowc/20260101T000000Z/none/20260101T010000Z/surf/hrpns/5/10/20.png',
			expect.objectContaining({ signal: expect.any(AbortSignal) })
		);
		expect([...new Uint8Array(result.data as ArrayBuffer)]).toEqual([1, 2, 3]);
	});

	it('returns empty data when the nowcast target times are missing', async () => {
		const { getJmaLayerProtocolAction } = await loadProtocols();
		const fetchMock = vi.fn(async () => jsonResponse([{ basetime: '', validtime: '' }]));
		vi.stubGlobal('fetch', fetchMock);

		const result = await getJmaLayerProtocolAction('jma')(
			{ url: 'jma://nowc/surf/hrpn/5/10/20.png' } as never,
			new AbortController()
		);

		expect(result).toEqual({ data: undefined });
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('uses the Japan target times for zoom >= 6 and the latest entry', async () => {
		const { getJmaLayerProtocolAction } = await loadProtocols();
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.endsWith('/targetTimes_jp.json')) {
				return jsonResponse([
					{ basetime: 'old-base', validtime: 'old-valid' },
					{ basetime: 'base-jp', validtime: 'valid-jp' }
				]);
			}
			if (url.endsWith('.jpg')) return bytesResponse([9, 8]);
			throw new Error(`Unexpected URL: ${url}`);
		});
		vi.stubGlobal('fetch', fetchMock);

		const result = await getJmaLayerProtocolAction('jma')(
			{ url: 'jma://satimg/band/prod/6/10/20.jpg' } as never,
			new AbortController()
		);

		expect(fetchMock.mock.calls[1]?.[0]).toBe(
			'https://www.jma.go.jp/bosai/himawari/data/satimg/base-jp/jp/valid-jp/band/prod/6/10/20.jpg'
		);
		expect([...new Uint8Array(result.data as ArrayBuffer)]).toEqual([9, 8]);
	});

	it('uses the full-disk target times for zoom < 6', async () => {
		const { getJmaLayerProtocolAction } = await loadProtocols();
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.endsWith('/targetTimes_fd.json')) {
				return jsonResponse([{ basetime: 'base-fd', validtime: 'valid-fd' }]);
			}
			if (url.endsWith('.jpg')) return bytesResponse([4]);
			throw new Error(`Unexpected URL: ${url}`);
		});
		vi.stubGlobal('fetch', fetchMock);

		await getJmaLayerProtocolAction('jma')(
			{ url: 'jma://satimg/band/prod/2/10/20.jpg' } as never,
			new AbortController()
		);

		expect(fetchMock.mock.calls[1]?.[0]).toBe(
			'https://www.jma.go.jp/bosai/himawari/data/satimg/base-fd/fd/valid-fd/band/prod/2/10/20.jpg'
		);
	});

	it('converts a JPEG satellite tile to PNG when the extension is .jpg.png', async () => {
		const { getJmaLayerProtocolAction } = await loadProtocols();
		let output: Uint8ClampedArray | undefined;
		const context = {
			drawImage: vi.fn(),
			getImageData: vi.fn(() => ({
				data: new Uint8ClampedArray([10, 20, 30, 255, 200, 10, 20, 255]),
				width: 2,
				height: 1
			})),
			putImageData: vi.fn((imageData: { data: Uint8ClampedArray }) => {
				output = new Uint8ClampedArray(imageData.data);
			})
		};
		class OffscreenCanvasStub {
			constructor(
				public width: number,
				public height: number
			) {}
			getContext() {
				return context;
			}
			convertToBlob() {
				return Promise.resolve(
					new Blob([new Uint8Array(output ?? new Uint8Array())], { type: 'image/png' })
				);
			}
		}
		vi.stubGlobal('OffscreenCanvas', OffscreenCanvasStub);
		vi.stubGlobal(
			'createImageBitmap',
			vi.fn(async () => ({ width: 2, height: 1 }))
		);
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: RequestInfo | URL) => {
				const url = String(input);
				if (url.endsWith('/targetTimes_fd.json')) {
					return jsonResponse([{ basetime: 'b', validtime: 'v' }]);
				}
				return bytesResponse([1, 2, 3]);
			})
		);

		const result = await getJmaLayerProtocolAction('jma')(
			{ url: 'jma://satimg/band/prod/2/10/20.jpg.png' } as never,
			new AbortController()
		);

		expect([...new Uint8Array(result.data as ArrayBuffer)]).toEqual([
			255, 255, 255, 10, 255, 255, 255, 200
		]);
	});

	it('rejects malformed URLs and failed responses', async () => {
		const { getJmaLayerProtocolAction } = await loadProtocols();
		const action = getJmaLayerProtocolAction('jma');

		await expect(
			action({ url: 'other://nowc/surf/hrpn/5/10/20.png' } as never, new AbortController())
		).rejects.toThrow('Tile URL must be starts with jma://');
		await expect(
			action({ url: 'jma://unknown/path' } as never, new AbortController())
		).rejects.toThrow('Unsupported URL');
		await expect(
			action({ url: 'jma://nowc/surf/hrpn/bad' } as never, new AbortController())
		).rejects.toThrow('Invalid URL format');
		await expect(
			action({ url: 'jma://satimg/band/prod' } as never, new AbortController())
		).rejects.toThrow('Invalid URL format');

		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse([{ basetime: '', validtime: '' }]))
		);
		await expect(
			action({ url: 'jma://satimg/band/prod/2/10/20.jpg' } as never, new AbortController())
		).resolves.toEqual({ data: undefined });
	});

	it('converts a raw cloud satellite fetch through the PNG protocol action', async () => {
		const { getCloudSatelliteToPngProtocolAction } = await loadProtocols();
		const context = {
			drawImage: vi.fn(),
			getImageData: vi.fn(() => ({
				data: new Uint8ClampedArray([20, 0, 0, 255]),
				width: 1,
				height: 1
			})),
			putImageData: vi.fn()
		};
		class OffscreenCanvasStub {
			constructor(
				public width: number,
				public height: number
			) {}
			getContext() {
				return context;
			}
			convertToBlob() {
				return Promise.resolve(
					new Blob([new Uint8Array([255, 255, 255, 20])], { type: 'image/png' })
				);
			}
		}
		vi.stubGlobal('OffscreenCanvas', OffscreenCanvasStub);
		vi.stubGlobal(
			'createImageBitmap',
			vi.fn(async () => ({ width: 1, height: 1 }))
		);
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => bytesResponse([1]))
		);

		const result = await getCloudSatelliteToPngProtocolAction('cloud-satellite-png')(
			{ url: 'cloud-satellite-png://https://example.test/tile.jpg' } as never,
			new AbortController()
		);

		expect([...new Uint8Array(result.data as ArrayBuffer)]).toEqual([255, 255, 255, 20]);
	});
});
