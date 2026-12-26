import * as maplibregl from 'maplibre-gl';
import { GeoJSONVT, toVectorTile } from '@maplibre/geojson-vt';
import { fromVectorTileJs } from '@maplibre/vt-pbf';
import { feature as decodeTopojson } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import type * as GeoJSON from 'geojson';

const PROTOCOL_PREFIX = 'geojson-tile://';
const TILE_PATH = /^(.*)\/(\d+)\/(\d+)\/(\d+)\.(geojson|topojson)((?:[?#].*)?)$/i;
const VECTOR_LAYER = 'v';
const EMPTY_MVT = new Uint8Array(0);

type TileAddress = {
	z: number;
	x: number;
	y: number;
	format: 'geojson' | 'topojson';
	base: string;
	suffix: string;
};

type DecodedRequest = {
	template: string;
	address: TileAddress;
	maxNativeZoom: number | null;
};

function parseMaxNativeZoom(options: string): number | null {
	const match = options.match(/(?:^|;)maxNativeZoom=(\d+(?:\.\d+)?)(?:;|$)/);
	return match === null ? null : Number(match[1]);
}

function decodeRequestUrl(request: string): DecodedRequest {
	// compatible with the `geojson-tile://` URL convention as https://qiita.com/mg_kudo/items/832ee30ed39b6c25df60

	if (!request.startsWith(PROTOCOL_PREFIX)) {
		throw new Error(`Not a ${PROTOCOL_PREFIX} request: ${request}`);
	}
	const body = request.slice(PROTOCOL_PREFIX.length);
	const separator = body.indexOf(';');
	const options = separator === -1 ? '' : body.slice(0, separator);
	const template = separator === -1 ? body : body.slice(separator + 1);

	const match = template.match(TILE_PATH);
	if (match === null) {
		throw new Error(`Expected a {z}/{x}/{y}.geojson or .topojson URL: ${template}`);
	}
	const [, base, zText, xText, yText, formatText, suffix] = match;
	return {
		template,
		address: {
			z: Number(zText),
			x: Number(xText),
			y: Number(yText),
			format: formatText.toLowerCase() as 'geojson' | 'topojson',
			base,
			suffix
		},
		maxNativeZoom: parseMaxNativeZoom(options)
	};
}

function resolveNativeTileUrl(address: TileAddress, maxNativeZoom: number): string {
	const nativeZ = Math.min(address.z, Math.floor(maxNativeZoom));
	const shift = address.z - nativeZ;
	return `${address.base}/${nativeZ}/${address.x >> shift}/${address.y >> shift}.${address.format}${address.suffix}`;
}

function asFeatureCollection(data: unknown): GeoJSON.FeatureCollection {
	if (
		typeof data === 'object' &&
		data !== null &&
		(data as { type?: unknown }).type === 'FeatureCollection' &&
		Array.isArray((data as { features?: unknown }).features)
	) {
		return data as GeoJSON.FeatureCollection;
	}
	throw new Error('Expected a GeoJSON FeatureCollection');
}

function collectTopojsonFeatures(data: unknown): GeoJSON.FeatureCollection {
	const topology = data as Topology;
	if (typeof topology !== 'object' || topology === null || typeof topology.objects !== 'object') {
		throw new Error('Expected a TopoJSON Topology containing "objects"');
	}
	const features: GeoJSON.Feature[] = [];
	for (const object of Object.values(topology.objects)) {
		const converted = decodeTopojson(topology, object);
		if (converted.type === 'FeatureCollection') {
			features.push(...converted.features);
		} else {
			features.push(converted);
		}
	}
	return { type: 'FeatureCollection', features };
}

async function fetchTileData(
	url: string,
	format: 'geojson' | 'topojson',
	signal: AbortSignal
): Promise<GeoJSON.FeatureCollection> {
	const response = await fetch(url, { signal });
	if (response.status === 404) {
		return { type: 'FeatureCollection', features: [] };
	}
	if (!response.ok) {
		throw new Error(`Cannot load ${url}: HTTP ${response.status}`);
	}
	const payload: unknown = await response.json();
	return format === 'geojson' ? asFeatureCollection(payload) : collectTopojsonFeatures(payload);
}

function encodeMvt(
	geojson: GeoJSON.FeatureCollection,
	z: number,
	x: number,
	y: number
): Uint8Array {
	const index = new GeoJSONVT(geojson, {
		generateId: true,
		indexMaxZoom: z,
		maxZoom: z
	});
	const tile = index.getTile(z, x, y);
	if (tile === null) {
		return EMPTY_MVT;
	}
	const vectorTile = toVectorTile({ [VECTOR_LAYER]: tile }, { extent: 4096 });
	return fromVectorTileJs(vectorTile);
}

export function getGeoJsonProtocolAction(): maplibregl.AddProtocolAction {
	return async (params, abortController) => {
		const { template, address, maxNativeZoom } = decodeRequestUrl(params.url);
		const sourceUrl =
			maxNativeZoom === null ? template : resolveNativeTileUrl(address, maxNativeZoom);
		const geojson = await fetchTileData(sourceUrl, address.format, abortController.signal);
		return { data: encodeMvt(geojson, address.z, address.x, address.y) };
	};
}
