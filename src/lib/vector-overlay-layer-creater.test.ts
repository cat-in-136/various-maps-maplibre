import type * as maplibregl from 'maplibre-gl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Layer } from './layer-config';
import { VectorOverlayLayerCreator } from './vector-overlay-layer-creater';

class SourceStub {
	constructor(public spec: unknown) {}
	serialize() {
		return this.spec;
	}
}

class MapStub {
	sources = new Map<string, SourceStub>();
	layers = new Map<string, Record<string, unknown>>();
	sprites = new Map<string, string>();
	glyphs: string | undefined;
	getSource = vi.fn((id: string) => this.sources.get(id));
	getLayer = vi.fn((id: string) => this.layers.get(id));
	addSource = vi.fn((id: string, source: unknown) => {
		this.sources.set(id, source instanceof SourceStub ? source : new SourceStub(source));
	});
	addLayer = vi.fn((layer: Record<string, unknown>) => {
		this.layers.set(layer.id as string, layer);
	});
	removeSource = vi.fn((id: string) => {
		this.sources.delete(id);
	});
	removeLayer = vi.fn((id: string) => {
		this.layers.delete(id);
	});
	getSprite = vi.fn(() => [...this.sprites].map(([id, url]) => ({ id, url })));
	addSprite = vi.fn((id: string, url: string) => {
		this.sprites.set(id, url);
	});
	removeSprite = vi.fn((id: string) => {
		this.sprites.delete(id);
	});
	getGlyphs = vi.fn(() => this.glyphs);
	setGlyphs = vi.fn((glyphs: string) => {
		this.glyphs = glyphs;
	});
	getStyle = vi.fn(() => ({ layers: [...this.layers.values()] }));
}

const layer: Layer = {
	type: 'Layer',
	id: 'overlay',
	title: 'Overlay',
	url: 'https://example.test/overlay.json'
};

function jsonResponse(body: unknown) {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});
}

function makeMap() {
	return new MapStub() as unknown as maplibregl.Map & MapStub;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('VectorOverlayLayerCreator.addToMap', () => {
	it('adds sources, renames conflicting sources and prefixes layer IDs', async () => {
		const map = makeMap();
		map.sources.set('shared', new SourceStub({ type: 'vector', url: 'old' }));
		map.sources.set('same', new SourceStub({ type: 'vector', url: 'same' }));
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				jsonResponse({
					version: 8,
					sources: {
						shared: { type: 'vector', url: 'new' },
						same: { type: 'vector', url: 'same' },
						fresh: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }
					},
					layers: [
						{ id: 'background', type: 'background' },
						{ id: 'line', type: 'line', source: 'shared' },
						{ id: 'same-line', type: 'line', source: 'same' },
						{ id: 'fresh-line', type: 'line', source: 'fresh' }
					]
				})
			)
		);

		await VectorOverlayLayerCreator.addToMap(layer, map);

		expect(map.sources.has('source-overlay-shared')).toBe(true);
		expect(map.sources.has('fresh')).toBe(true);
		expect(map.sources.get('same')?.spec).toEqual({ type: 'vector', url: 'same' });
		expect(map.layers.get('layer-overlay-background')).toMatchObject({ type: 'background' });
		expect(map.layers.get('layer-overlay-line')).toMatchObject({
			source: 'source-overlay-shared'
		});
		expect(map.layers.get('layer-overlay-same-line')).toMatchObject({ source: 'same' });
	});

	it('merges sprites and rewrites symbol icon-image references', async () => {
		const map = makeMap();
		map.sprites.set('layer-overlay-default', 'old-sprite');
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				jsonResponse({
					version: 8,
					sprite: 'https://example.test/sprite',
					sources: {
						source: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }
					},
					layers: [
						{
							id: 'symbol',
							type: 'symbol',
							source: 'source',
							layout: { 'icon-image': 'marker' }
						}
					]
				})
			)
		);

		await VectorOverlayLayerCreator.addToMap(layer, map);

		expect(map.removeSprite).toHaveBeenCalledWith('layer-overlay-default');
		expect(map.addSprite).toHaveBeenCalledWith(
			'layer-overlay-default',
			'https://example.test/sprite'
		);
		const symbol = map.layers.get('layer-overlay-symbol');
		const layout = symbol?.layout as Record<string, unknown> | undefined;
		expect(Array.isArray(layout?.['icon-image'])).toBe(true);
		expect(JSON.stringify(layout?.['icon-image'])).toContain('layer-overlay-default:');
	});

	it('ignores failed responses and unsupported styles', async () => {
		const map = makeMap();
		const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response('', { status: 404 }))
		);

		await VectorOverlayLayerCreator.addToMap(layer, map);
		expect(map.addSource).not.toHaveBeenCalled();

		vi.stubGlobal(
			'fetch',
			vi.fn(async () => jsonResponse({ version: 7 }))
		);
		await VectorOverlayLayerCreator.addToMap(layer, map);
		expect(map.addSource).not.toHaveBeenCalled();
		expect(debug).toHaveBeenCalled();
	});
});

describe('VectorOverlayLayerCreator.removeFromMap', () => {
	it('removes prefixed layers and only sources that are no longer referenced', () => {
		const map = makeMap();
		map.layers.set('layer-overlay-a', { id: 'layer-overlay-a', source: 'a' });
		map.layers.set('layer-overlay-b', { id: 'layer-overlay-b', source: 'b' });
		map.layers.set('layer-other-c', { id: 'layer-other-c', source: 'c' });

		VectorOverlayLayerCreator.removeFromMap(layer, map);

		expect(map.removeLayer.mock.calls.map(([id]) => id).sort()).toEqual([
			'layer-overlay-a',
			'layer-overlay-b'
		]);
		expect(map.removeSource.mock.calls.map(([id]) => id).sort()).toEqual(['a', 'b']);
		expect(map.layers.has('layer-other-c')).toBe(true);
	});
});
