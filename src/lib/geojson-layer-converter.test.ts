import type * as maplibregl from 'maplibre-gl';
import { describe, expect, it, vi } from 'vitest';
import { GeoJsonLayerConverter } from './geojson-layer-converter';
import type { Layer } from './layer-config';

class MapStub {
	sources = new Map<string, unknown>();
	layers = new Map<string, Record<string, unknown>>();
	addSource = vi.fn((id: string, source: unknown) => {
		this.sources.set(id, source);
	});
	addLayer = vi.fn((layer: Record<string, unknown>) => {
		this.layers.set(layer.id as string, layer);
	});
	removeLayer = vi.fn((id: string) => {
		this.layers.delete(id);
	});
	removeSource = vi.fn((id: string) => {
		this.sources.delete(id);
	});
	setPaintProperty = vi.fn();
	on = vi.fn();
	getCanvas = vi.fn(() => ({ style: { cursor: '' } }));
}

function makeMap() {
	return new MapStub() as unknown as maplibregl.Map & MapStub;
}

const baseLayer: Layer = {
	type: 'Layer',
	id: 'sample',
	title: 'Sample',
	url: 'https://example.test/{z}/{x}/{y}.geojson'
};

describe('GeoJsonLayerConverter.addToMap', () => {
	it('adds vector-tile sources and the four GeoJSON layers', () => {
		const map = makeMap();
		GeoJsonLayerConverter.addToMap(
			{ tile: 'geojson' },
			{
				...baseLayer,
				maxNativeZoom: 12,
				maxZoom: 16,
				minZoom: 2
			},
			map
		);

		expect(map.sources.get('source-sample-geojson')).toEqual({
			type: 'vector',
			tiles: [`geojson-tile://maxNativeZoom=12;${baseLayer.url}`],
			scheme: 'xyz',
			attribution: undefined,
			maxzoom: 16,
			minzoom: 2
		});
		expect([...map.layers.keys()]).toEqual([
			'layer-sample-geojson-fill',
			'layer-sample-geojson-line',
			'layer-sample-geojson-circle',
			'layer-sample-geojson-symbol-icon-image'
		]);
		for (const layer of map.layers.values()) {
			expect(layer['source-layer']).toBe('v');
		}
	});

	it('prefixes KML, TopoJSON and GPX single-file URLs', () => {
		for (const [url, expected] of [
			['https://example.test/data.kml', 'kml://https://example.test/data.kml'],
			['https://example.test/data.topojson', 'topojson://https://example.test/data.topojson'],
			['https://example.test/data.gpx', 'gpx://https://example.test/data.gpx']
		] as const) {
			const map = makeMap();
			GeoJsonLayerConverter.addToMap({ single: 'geojson' }, { ...baseLayer, url }, map);
			expect(map.sources.get('source-sample-geojson')).toEqual({
				type: 'geojson',
				data: expected,
				attribution: ''
			});
		}
	});

	it('keeps already-prefixed and ordinary single-file URLs unchanged', () => {
		for (const [url, expected] of [
			['kml://https://example.test/data.kml', 'kml://https://example.test/data.kml'],
			['https://example.test/data.geojson', 'https://example.test/data.geojson']
		] as const) {
			const map = makeMap();
			GeoJsonLayerConverter.addToMap({ single: 'geojson' }, { ...baseLayer, url }, map);
			expect((map.sources.get('source-sample-geojson') as { data: string }).data).toBe(expected);
		}
	});
});

describe('GeoJsonLayerConverter updates and removal', () => {
	it('removes all related layers and the source', () => {
		const map = makeMap();
		GeoJsonLayerConverter.removeFromMap(baseLayer, map);

		expect(map.removeLayer.mock.calls.map(([id]) => id)).toEqual([
			'layer-sample-geojson-fill',
			'layer-sample-geojson-line',
			'layer-sample-geojson-circle',
			'layer-sample-geojson-symbol-icon-image'
		]);
		expect(map.removeSource).toHaveBeenCalledWith('source-sample-geojson');
	});

	it('sets opacity from a 0-255 value and restores defaults when omitted', () => {
		const map = makeMap();
		GeoJsonLayerConverter.updateOpacity(baseLayer, map, 255);
		expect(map.setPaintProperty).toHaveBeenCalledTimes(4);
		expect(map.setPaintProperty).toHaveBeenCalledWith(
			'layer-sample-geojson-fill',
			'fill-opacity',
			1
		);
		expect(map.setPaintProperty).toHaveBeenCalledWith(
			'layer-sample-geojson-symbol-icon-image',
			'icon-opacity',
			1
		);

		map.setPaintProperty.mockClear();
		GeoJsonLayerConverter.updateOpacity(baseLayer, map, 0);
		expect(map.setPaintProperty).toHaveBeenCalledWith(
			'layer-sample-geojson-fill',
			'fill-opacity',
			0
		);

		map.setPaintProperty.mockClear();
		GeoJsonLayerConverter.updateOpacity(baseLayer, map);
		expect(map.setPaintProperty).toHaveBeenCalledWith(
			'layer-sample-geojson-fill',
			'fill-opacity',
			expect.any(Array)
		);
		expect(map.setPaintProperty).toHaveBeenCalledWith(
			'layer-sample-geojson-symbol-icon-image',
			'icon-opacity',
			expect.any(Array)
		);
	});

	it('sets explicit colors and restores defaults when omitted', () => {
		const map = makeMap();
		GeoJsonLayerConverter.updateColor(baseLayer, map, '#123456');
		expect(map.setPaintProperty).toHaveBeenCalledTimes(3);
		expect(map.setPaintProperty).toHaveBeenCalledWith(
			'layer-sample-geojson-circle',
			'circle-color',
			'#123456'
		);

		map.setPaintProperty.mockClear();
		GeoJsonLayerConverter.updateColor(baseLayer, map);
		expect(map.setPaintProperty).toHaveBeenCalledWith(
			'layer-sample-geojson-circle',
			'circle-color',
			expect.any(Array)
		);
	});
});
