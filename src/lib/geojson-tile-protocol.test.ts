import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGeoJsonProtocolAction } from './geojson-tile-protocol';

function jsonResponse(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

function runAction(url: string) {
	const action = getGeoJsonProtocolAction();
	return action({ url } as never, new AbortController());
}

const pointCollection = {
	type: 'FeatureCollection',
	features: [
		{
			type: 'Feature',
			properties: { name: 'point' },
			geometry: { type: 'Point', coordinates: [0, 0] }
		}
	]
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('GeoJSON tile protocol', () => {
	it('fetches a GeoJSON tile and returns encoded MVT data', async () => {
		const fetchMock = vi.fn(async () => jsonResponse(pointCollection));
		vi.stubGlobal('fetch', fetchMock);

		const result = await runAction('geojson-tile://https://example.test/tiles/0/0/0.geojson');

		expect(fetchMock).toHaveBeenCalledWith(
			'https://example.test/tiles/0/0/0.geojson',
			expect.objectContaining({ signal: expect.any(AbortSignal) })
		);
		expect(await result.data).toBeInstanceOf(Uint8Array);
		expect((result.data as Uint8Array).byteLength).toBeGreaterThan(0);
	});

	it('resolves maxNativeZoom to a lower-zoom tile URL', async () => {
		const fetchMock = vi.fn(async () => new Response('', { status: 404 }));
		vi.stubGlobal('fetch', fetchMock);

		const result = await runAction(
			'geojson-tile://maxNativeZoom=3.7;https://example.test/tiles/5/20/10.geojson?x=1'
		);

		expect(fetchMock).toHaveBeenCalledWith(
			'https://example.test/tiles/3/5/2.geojson?x=1',
			expect.any(Object)
		);
		expect(result.data).toEqual(new Uint8Array(0));
	});

	it('converts TopoJSON objects into a FeatureCollection before encoding', async () => {
		const topology = {
			type: 'Topology',
			objects: {
				points: { type: 'Point', coordinates: [0, 0] }
			},
			arcs: []
		};
		const fetchMock = vi.fn(async () => jsonResponse(topology));
		vi.stubGlobal('fetch', fetchMock);

		const result = await runAction('geojson-tile://https://example.test/t/0/0/0.topojson');

		expect(fetchMock).toHaveBeenCalledWith(
			'https://example.test/t/0/0/0.topojson',
			expect.any(Object)
		);
		expect((result.data as Uint8Array).byteLength).toBeGreaterThan(0);
	});

	it('treats a missing tile as empty data and rejects HTTP errors', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response('', { status: 404 }))
		);
		await expect(runAction('geojson-tile://https://example.test/0/0/0.geojson')).resolves.toEqual({
			data: new Uint8Array(0)
		});

		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response('', { status: 500 }))
		);
		await expect(runAction('geojson-tile://https://example.test/0/0/0.geojson')).rejects.toThrow(
			'Cannot load https://example.test/0/0/0.geojson: HTTP 500'
		);
	});

	it('rejects invalid protocol URLs and payloads', async () => {
		await expect(runAction('https://example.test/0/0/0.geojson')).rejects.toThrow(
			'Not a geojson-tile:// request'
		);
		await expect(runAction('geojson-tile://https://example.test/tiles.geojson')).rejects.toThrow(
			'Expected a {z}/{x}/{y}.geojson or .topojson URL'
		);

		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ type: 'Feature' }))
		);
		await expect(runAction('geojson-tile://https://example.test/0/0/0.geojson')).rejects.toThrow(
			'Expected a GeoJSON FeatureCollection'
		);

		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ type: 'Topology' }))
		);
		await expect(runAction('geojson-tile://https://example.test/0/0/0.topojson')).rejects.toThrow(
			'Expected a TopoJSON Topology containing "objects"'
		);
	});
});
