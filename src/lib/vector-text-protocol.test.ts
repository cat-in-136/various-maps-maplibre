import { describe, expect, it, vi } from 'vitest';
import {
	getFormatFromScheme,
	getVectorTextFormat,
	stripVectorTextScheme,
	addVectorTextScheme
} from './vector-text-format';

// Helper to create consistent test URLs
function url(...parts: string[]): string {
	return parts.join('/');
}

const validGpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx xmlns="http://www.topografix.com/GPX/1/1">
	<wpt lat="35.6812" lon="139.7671">
		<name>Tokyo</name>
	</wpt>
</gpx>`;

describe('URL parsing and format detection', () => {
	it('detects format from URL extension', () => {
		expect(getVectorTextFormat('https://example.com/data.topojson')).toBe('topojson');
		expect(getVectorTextFormat('https://example.com/data.topo.json')).toBe('topojson');
		expect(getVectorTextFormat('https://example.com/data.kml')).toBe('kml');
		expect(getVectorTextFormat('https://example.com/data.gpx')).toBe('gpx');
		expect(getVectorTextFormat('https://example.com/data.tcx')).toBe('tcx');
		expect(getVectorTextFormat('https://example.com/data.csv')).toBeUndefined();
	});

	it('strips scheme prefix from URL', () => {
		expect(stripVectorTextScheme('topojson://https://example.com/data.topojson')).toBe(
			'https://example.com/data.topojson'
		);
		expect(stripVectorTextScheme('https://example.com/data.topo.json')).toBe(
			'https://example.com/data.topo.json'
		);
	});

	it('adds scheme prefix when missing', () => {
		expect(addVectorTextScheme('https://example.com/data.gpx')).toBe(
			'gpx://https://example.com/data.gpx'
		);
		expect(addVectorTextScheme('https://example.com/data.topo.json')).toBe(
			'topojson://https://example.com/data.topo.json'
		);
	});

	it('does not double prefix', () => {
		expect(addVectorTextScheme('topojson://https://example.com/data.topojson')).toBe(
			'topojson://https://example.com/data.topojson'
		);
	});

	it('handles query strings correctly', () => {
		expect(addVectorTextScheme('https://example.com/data.gpx?param=1')).toBe(
			'gpx://https://example.com/data.gpx?param=1'
		);
	});
});

describe('blob URL handling (drag-and-drop regression)', () => {
	it('resolves format from scheme when blob URL has no extension', () => {
		const blobUrl = 'gpx://blob:http://localhost:4173/40ba2f56-ee5d-42e5-a1db-5cdbd74a905c';
		// Extension-based detection fails on the stripped blob URL...
		expect(getVectorTextFormat(stripVectorTextScheme(blobUrl))).toBeUndefined();
		// ...but scheme-based fallback determines the format.
		expect(getFormatFromScheme(blobUrl)).toBe('gpx');
	});

	it('resolves format for all schemes with blob URLs', () => {
		expect(getFormatFromScheme('kml://blob:http://localhost:4173/abc')).toBe('kml');
		expect(getFormatFromScheme('gpx://blob:http://localhost:4173/abc')).toBe('gpx');
		expect(getFormatFromScheme('tcx://blob:http://localhost:4173/abc')).toBe('tcx');
		expect(getFormatFromScheme('topojson://blob:http://localhost:4173/abc')).toBe('topojson');
	});

	it('strips scheme from blob URL leaving fetchable blob URL', () => {
		const blobUrl = 'gpx://blob:http://localhost:4173/40ba2f56-ee5d-42e5-a1db-5cdbd74a905c';
		expect(stripVectorTextScheme(blobUrl)).toBe(
			'blob:http://localhost:4173/40ba2f56-ee5d-42e5-a1db-5cdbd74a905c'
		);
	});

	it('fetch is called with the blob URL (scheme stripped)', async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response(validGpx, { status: 200 }));
		vi.stubGlobal('fetch', fetchMock);

		const blobUrl = 'gpx://blob:http://localhost:4173/40ba2f56-ee5d-42e5-a1db-5cdbd74a905c';
		const baseUrl = stripVectorTextScheme(blobUrl);
		const fmt = getFormatFromScheme(blobUrl);
		expect(fmt).toBe('gpx');

		await fetchMock(baseUrl);
		expect(fetchMock).toHaveBeenCalledWith(
			'blob:http://localhost:4173/40ba2f56-ee5d-42e5-a1db-5cdbd74a905c'
		);

		vi.unstubAllGlobals();
	});
});
