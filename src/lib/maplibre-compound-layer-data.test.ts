import { describe, expect, it } from 'vitest';

const modules = import.meta.glob('./maplibre-compound-layer-data/*.ts', { eager: true });

const KNOWN_DUPLICATES: Record<string, string[]> = {
	'./maplibre-compound-layer-data/arcgis.ts#ARCGIS_VECTOR_OVERLAY_LAYERS': [
		'overlay-arcgis-Hybrid-Reference-Layer'
	],
	'./maplibre-compound-layer-data/free-misc.ts#MISC_BASE_LAYERS': [
		'base-rekichizu-mierune-hiragana'
	],
	'./maplibre-compound-layer-data/free.ts#BASE_LAYER_DEFAULT': [
		'base-osm-bright',
		'base-osm-tonar-ja',
		'base-std',
		'base-rekichizu-mierune-hiragana'
	],
	'./maplibre-compound-layer-data/free.ts#OVERLAY_LAYER_DEFAULT': [
		'overlay-arcgis-Hybrid-Reference-Layer',
		'overlay-openrailwaymap-standard',
		'overlay-weather-noaa-nesdis-GOES-GOES-current'
	],
	'./maplibre-compound-layer-data/gsi.ts#GSI_VECTOR_BASE_LAYERS': ['base-std'],
	'./maplibre-compound-layer-data/osm.ts#OSM_VECTOR_BASE_LAYERS': [
		'base-osm-bright',
		'base-osm-tonar-ja'
	],
	'./maplibre-compound-layer-data/osm.ts#OSM_RASTER_OVERLAY_LAYERS': [
		'overlay-openrailwaymap-standard'
	],
	'./maplibre-compound-layer-data/weather.ts#WEATHER_OVERLAY_LAYERS': [
		'overlay-weather-noaa-nesdis-GOES-GOES-current'
	]
};

function collectLayerIds(entries: Array<Record<string, unknown>>): string[] {
	const ids: string[] = [];
	for (const entry of entries) {
		if (entry.type === 'Layer' && typeof entry.id === 'string') ids.push(entry.id);
		if (entry.type === 'LayerGroup' && Array.isArray(entry.entries)) {
			ids.push(...collectLayerIds(entry.entries as Array<Record<string, unknown>>));
		}
	}
	return ids;
}

describe('compound layer data', () => {
	it('does not introduce duplicate layer IDs beyond the known baseline', () => {
		const actual: Record<string, string[]> = {};
		for (const [file, exports] of Object.entries(modules)) {
			for (const [name, value] of Object.entries(exports as Record<string, unknown>)) {
				if (!Array.isArray(value)) continue;
				const ids = collectLayerIds(value as Array<Record<string, unknown>>);
				const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
				if (duplicates.length > 0) actual[`${file}#${name}`] = duplicates;
			}
		}

		expect(actual).toEqual(KNOWN_DUPLICATES);
	});
});
