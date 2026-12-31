/**
 * Shared format detection / URL rewriting for vector text protocols.
 *
 * Supported schemes: topojson://, kml://, gpx://, tcx://
 * Supported file extensions: .topojson, .topo.json, .kml, .gpx, .tcx (case-insensitive)
 *
 * CSV / TSV / OSM / polyline are intentionally unsupported.
 */

import * as maplibregl from 'maplibre-gl';
import { feature as decodeTopojson } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import type * as GeoJSON from 'geojson';
import { gpx, kml, tcx } from '@tmcw/togeojson';

export type VectorTextFormat = 'topojson' | 'kml' | 'gpx' | 'tcx';

export const VECTOR_TEXT_FORMATS: VectorTextFormat[] = ['topojson', 'kml', 'gpx', 'tcx'];

const SCHEME_PREFIX: Record<VectorTextFormat, string> = {
	topojson: 'topojson://',
	kml: 'kml://',
	gpx: 'gpx://',
	tcx: 'tcx://'
};

/**
 * A single track point extracted from GPX XML.
 * lon/lat are mandatory; every child element under trkpt
 * (ele, time, hr, extensions like gpxtpx:hr, etc.) is captured
 * into an object property keyed by its local tag name.
 */
export type TrackPoint = {
	lon: number;
	lat: number;
	[key: string]: unknown;
};

/** Convert numeric strings to numbers, otherwise keep as string. */
function parseNumericText(text: string): unknown {
	const trimmed = text.trim();
	if (trimmed === '') return text;
	const n = Number(trimmed);
	if (!Number.isFinite(n)) return text;
	// Preserve identifiers with meaningful leading zeros (e.g. "001").
	if (/^[+-]?0\d/.test(trimmed)) return text;
	return n;
}

function localNameOf(el: Element): string {
	return el.localName || el.tagName;
}

function addRecordValue(record: Record<string, unknown>, name: string, value: unknown): void {
	const existing = record[name];
	if (existing === undefined) {
		record[name] = value;
	} else if (Array.isArray(existing)) {
		existing.push(value);
	} else {
		record[name] = [existing, value];
	}
}

/**
 * Flatten child elements of `el` into a plain record keyed by local tag name.
 * Nested containers such as GPX <extensions><gpxtpx:TrackPointExtension>... are
 * traversed so leaf values like <gpxtpx:hr> surface as `hr`.
 */
function collectChildValues(el: Element, record: Record<string, unknown>): void {
	for (const child of Array.from(el.children)) {
		if (child.children.length > 0) {
			collectChildValues(child, record);
			continue;
		}
		const text = child.textContent?.trim();
		if (!text) continue;
		addRecordValue(record, localNameOf(child), parseNumericText(text));
	}
}

/**
 * Find trkpt elements under trk > trkseg, matching by local name so GPX files
 * using namespace prefixes (e.g. <gpx:trk>) are also supported.
 */
function collectTrackPointElements(root: Element, out: Element[] = []): Element[] {
	for (const child of Array.from(root.children)) {
		if (localNameOf(child) === 'trk') {
			for (const seg of Array.from(child.children)) {
				if (localNameOf(seg) !== 'trkseg') continue;
				for (const point of Array.from(seg.children)) {
					if (localNameOf(point) === 'trkpt') out.push(point);
				}
			}
		}
		collectTrackPointElements(child, out);
	}
	return out;
}

const EXTENSION_FORMATS: Record<string, VectorTextFormat> = {
	'.topo.json': 'topojson',
	'.topojson': 'topojson',
	'.kml': 'kml',
	'.gpx': 'gpx',
	'.tcx': 'tcx'
};

// Extensions sorted by length descending so `.topo.json` wins over `.json`.
const VECTOR_TEXT_EXTENSIONS: string[] = Object.keys(EXTENSION_FORMATS).sort(
	(a, b) => b.length - a.length
);

function stripQueryAndFragment(url: string): string {
	const questionMark = url.indexOf('?');
	const hash = url.indexOf('#');
	let end = url.length;
	if (questionMark !== -1) end = Math.min(end, questionMark);
	if (hash !== -1) end = Math.min(end, hash);
	return url.slice(0, end);
}

/**
 * Detect the vector text format from a URL or file path by its extension.
 * Query strings and fragments are ignored. Case-insensitive.
 * Returns `undefined` for unsupported formats.
 */
export function getVectorTextFormat(url: string): VectorTextFormat | undefined {
	const clean = stripQueryAndFragment(url).toLowerCase();
	for (const ext of VECTOR_TEXT_EXTENSIONS) {
		if (clean.endsWith(ext)) {
			return EXTENSION_FORMATS[ext];
		}
	}
	return undefined;
}

/**
 * Detect the vector text format from a scheme-prefixed URL (e.g. `gpx://blob:...`).
 * Returns `undefined` when the URL does not start with a supported scheme.
 */
export function getFormatFromScheme(url: string): VectorTextFormat | undefined {
	for (const fmt of VECTOR_TEXT_FORMATS) {
		const prefix = SCHEME_PREFIX[fmt];
		if (url.startsWith(prefix)) {
			return fmt;
		}
	}
	return undefined;
}

/**
 * Return `true` when `url` already starts with one of the supported scheme prefixes.
 */
export function hasVectorTextScheme(url: string): boolean {
	return VECTOR_TEXT_FORMATS.some((fmt) => url.startsWith(SCHEME_PREFIX[fmt]));
}

/**
 * Strip a supported scheme prefix from `url`. Returns `url` unchanged when no prefix matches.
 */
export function stripVectorTextScheme(url: string): string {
	for (const fmt of VECTOR_TEXT_FORMATS) {
		const prefix = SCHEME_PREFIX[fmt];
		if (url.startsWith(prefix)) {
			return url.slice(prefix.length);
		}
	}
	return url;
}

// Track points parsed while loading a GPX source, keyed by scheme-less URL.
const gpxTrackPointsCache = new Map<string, TrackPoint[]>();

/**
 * Return track points parsed for a GPX URL, or undefined if the URL has not
 * been loaded (or is not GPX). Avoids fetching the GPX file a second time.
 */
export function getGpxTrackPoints(url: string): TrackPoint[] | undefined {
	return gpxTrackPointsCache.get(stripVectorTextScheme(url));
}

/**
 * Parse GPX XML and extract track points from all trkseg elements.
 * Returns an array of TrackPoint objects.
 */
export function parseGpxTrackPoints(gpxXml: string): TrackPoint[] {
	const doc = new DOMParser().parseFromString(gpxXml, 'application/xml');
	const root = doc.documentElement;
	if (!root) return [];
	const trkPoints = collectTrackPointElements(root);

	const points: TrackPoint[] = [];

	for (const trkpt of trkPoints) {
		const latAttr = trkpt.getAttribute('lat');
		const lonAttr = trkpt.getAttribute('lon');

		// Skip missing or invalid coordinates (Number(null) would become 0).
		if (latAttr === null || latAttr.trim() === '' || lonAttr === null || lonAttr.trim() === '') {
			continue;
		}
		const lat = Number(latAttr);
		const lon = Number(lonAttr);
		if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

		const point: TrackPoint = { lon, lat };
		collectChildValues(trkpt, point);
		// Ensure a child element named lon/lat cannot overwrite the coordinates.
		point.lon = lon;
		point.lat = lat;

		points.push(point);
	}

	return points;
}

/**
 * Add a scheme prefix (`scheme://`) to `url` when its extension matches a supported format
 * and no scheme prefix is already present. Otherwise returns `url` unchanged.
 */
export function addVectorTextScheme(url: string): string {
	if (hasVectorTextScheme(url)) {
		return url;
	}
	const fmt = getVectorTextFormat(url);
	if (fmt === undefined) {
		return url;
	}
	return `${SCHEME_PREFIX[fmt]}${url}`;
}

/**
 * Main protocol handler for Vector Text Protocol.
 *
 * Supports:
 * - topojson:// (TopoJSON files)
 * - kml:// (KML files)
 * - gpx:// (GPX files)
 * - tcx:// (TCX files)
 *
 * @returns A promise that resolves to a MapLibre resource response containing a GeoJSON FeatureCollection.
 */
export const maplibreVectorTextProtocol = async (
	params: { url: string },
	abortController: AbortController
) => {
	// 1. Parse URL and strip scheme if present
	const { url } = params;
	const baseUrl = stripVectorTextScheme(url);
	// 2. Detect format: first try extension (works for file:// URLs), then fall back to scheme prefix (works for blob: URLs from drag-and-drop)
	let fmt = getVectorTextFormat(baseUrl);
	if (!fmt) {
		fmt = getFormatFromScheme(url);
	}
	if (!fmt) {
		throw new Error(`Unsupported vector text format for URL: ${url}`);
	}

	// 2. Fetch the underlying URL using the provided AbortController signal
	const response = await fetch(baseUrl, { signal: abortController.signal });
	if (!response.ok) {
		throw new Error(`Failed to fetch ${baseUrl}: HTTP ${response.status}`);
	}

	const text = await response.text();
	if (fmt === 'gpx') {
		try {
			gpxTrackPointsCache.set(baseUrl, parseGpxTrackPoints(text));
		} catch (err) {
			console.debug(`Failed to extract GPX track points from ${baseUrl}: ${err}`);
		}
	}
	const data = await convertFromFormat(fmt, text);
	return { data };
};

/**
 * Convert raw text data to a GeoJSON FeatureCollection based on the format.
 */
async function convertFromFormat(
	fmt: VectorTextFormat,
	text: string
): Promise<GeoJSON.FeatureCollection> {
	switch (fmt) {
		case 'topojson':
			return await convertTopoJson(text);
		case 'kml':
			return await convertKml(text);
		case 'gpx':
			return await convertGpx(text);
		case 'tcx':
			return await convertTcx(text);
		default:
			throw new Error(`Unsupported vector text format: ${fmt}`);
	}
}

/* ---------- TopoJSON ---------- */
async function convertTopoJson(text: string): Promise<GeoJSON.FeatureCollection> {
	try {
		const topology = JSON.parse(text) as Topology;
		const features: GeoJSON.Feature[] = [];
		for (const object of Object.values(topology.objects)) {
			const converted = decodeTopojson(topology, object);
			if (converted.type === 'FeatureCollection') {
				features.push(...converted.features);
			} else {
				features.push(converted);
			}
		}
		return {
			type: 'FeatureCollection',
			features
		};
	} catch (error) {
		throw new Error(`TopoJSON conversion failed: ${(error as Error).message}`);
	}
}

/* ---------- KML ---------- */
async function convertKml(text: string): Promise<GeoJSON.FeatureCollection> {
	try {
		const parser = new DOMParser();
		const doc = parser.parseFromString(text, 'text/xml');
		const kmlFeatures = kml(doc);
		const filtered = kmlFeatures.features.filter(
			(feature): feature is GeoJSON.Feature<GeoJSON.Geometry> => !!feature.geometry
		);
		return {
			type: 'FeatureCollection',
			features: filtered
		};
	} catch (error) {
		throw new Error(`KML conversion failed: ${(error as Error).message}`);
	}
}

/* ---------- GPX ---------- */
async function convertGpx(text: string): Promise<GeoJSON.FeatureCollection> {
	try {
		const parser = new DOMParser();
		const doc = parser.parseFromString(text, 'text/xml');
		const fc = gpx(doc);
		return {
			type: 'FeatureCollection',
			features: fc.features
		};
	} catch (error) {
		throw new Error(`GPX conversion failed: ${(error as Error).message}`);
	}
}

/* ---------- TCX ---------- */
async function convertTcx(text: string): Promise<GeoJSON.FeatureCollection> {
	try {
		const parser = new DOMParser();
		const doc = parser.parseFromString(text, 'text/xml');
		const fc = tcx(doc);
		return {
			type: 'FeatureCollection',
			features: fc.features
		};
	} catch (error) {
		throw new Error(`TCX conversion failed: ${(error as Error).message}`);
	}
}

/**
 * Register the vector text protocols with MapLibre.
 * Call this after loading maplibre-gl.
 */
export function registerProtocols(): void {
	maplibregl.addProtocol('topojson', (params, abortController) =>
		maplibreVectorTextProtocol(params, abortController)
	);
	maplibregl.addProtocol('kml', (params, abortController) =>
		maplibreVectorTextProtocol(params, abortController)
	);
	maplibregl.addProtocol('gpx', (params, abortController) =>
		maplibreVectorTextProtocol(params, abortController)
	);
	maplibregl.addProtocol('tcx', (params, abortController) =>
		maplibreVectorTextProtocol(params, abortController)
	);
}
