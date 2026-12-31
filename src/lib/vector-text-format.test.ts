import { describe, expect, it, vi } from 'vitest';
import {
	addVectorTextScheme,
	getFormatFromScheme,
	getVectorTextFormat,
	hasVectorTextScheme,
	stripVectorTextScheme
} from './vector-text-format';

// Helper to create consistent test URLs
function url(...parts: string[]): string {
	return parts.join('/');
}

describe('getVectorTextFormat', () => {
	it('detects topojson from .topojson extension', () => {
		expect(getVectorTextFormat(url('https://example.com/data.topojson'))).toBe('topojson');
	});

	it('detects topojson from .topo.json extension', () => {
		expect(getVectorTextFormat(url('https://example.com/data.topo.json'))).toBe('topojson');
	});

	it('detects kml from .kml extension (case insensitive)', () => {
		expect(getVectorTextFormat(url('https://example.com/data.KML'))).toBe('kml');
		expect(getVectorTextFormat(url('https://example.com/data.kml'))).toBe('kml');
	});

	it('detects gpx from .gpx extension', () => {
		expect(getVectorTextFormat(url('https://example.com/data.gpx'))).toBe('gpx');
	});

	it('detects tcx from .tcx extension', () => {
		expect(getVectorTextFormat(url('https://example.com/data.tcx'))).toBe('tcx');
	});

	it('ignores query strings when detecting format', () => {
		expect(getVectorTextFormat(url('https://example.com/data.topojson?x=1'))).toBe('topojson');
		expect(getVectorTextFormat(url('https://example.com/data.topojson#hash'))).toBe('topojson');
	});

	it('returns undefined for unsupported formats', () => {
		expect(getVectorTextFormat(url('https://example.com/data.csv'))).toBeUndefined();
		expect(getVectorTextFormat(url('https://example.com/data.geojson'))).toBeUndefined();
	});
});

describe('hasVectorTextScheme', () => {
	it('returns true for topojson:// URLs', () => {
		expect(hasVectorTextScheme('topojson://https://example.com/data.topojson')).toBe(true);
	});

	it('returns true for kml:// URLs', () => {
		expect(hasVectorTextScheme('kml://https://example.com/data.kml')).toBe(true);
	});

	it('returns true for gpx:// URLs', () => {
		expect(hasVectorTextScheme('gpx://https://example.com/data.gpx')).toBe(true);
	});

	it('returns true for tcx:// URLs', () => {
		expect(hasVectorTextScheme('tcx://https://example.com/data.tcx')).toBe(true);
	});

	it('returns false for regular URLs', () => {
		expect(hasVectorTextScheme('https://example.com/data.topojson')).toBe(false);
		expect(hasVectorTextScheme('http://example.com/kml')).toBe(false);
	});
});

describe('getFormatFromScheme', () => {
	it('detects format from topojson:// prefix', () => {
		expect(getFormatFromScheme('topojson://https://example.com/data.topojson')).toBe('topojson');
	});

	it('detects format from kml:// prefix', () => {
		expect(getFormatFromScheme('kml://https://example.com/data.kml')).toBe('kml');
	});

	it('detects format from gpx:// prefix', () => {
		expect(getFormatFromScheme('gpx://https://example.com/data.gpx')).toBe('gpx');
	});

	it('detects format from tcx:// prefix', () => {
		expect(getFormatFromScheme('tcx://https://example.com/data.tcx')).toBe('tcx');
	});

	it('works with blob URLs (drag-and-drop)', () => {
		expect(
			getFormatFromScheme('gpx://blob:http://localhost:4173/40ba2f56-ee5d-42e5-a1db-5cdbd74a905c')
		).toBe('gpx');
		expect(getFormatFromScheme('kml://blob:https://example.com/abc123')).toBe('kml');
		expect(getFormatFromScheme('tcx://blob:http://localhost:5173/xyz')).toBe('tcx');
		expect(getFormatFromScheme('topojson://blob:https://example.com/123')).toBe('topojson');
	});

	it('returns undefined for URLs without supported scheme', () => {
		expect(getFormatFromScheme('https://example.com/data.gpx')).toBeUndefined();
		expect(getFormatFromScheme('unknown://blob:http://localhost/xyz')).toBeUndefined();
		expect(getFormatFromScheme('')).toBeUndefined();
	});
});

describe('stripVectorTextScheme', () => {
	it('strips topojson:// prefix', () => {
		expect(stripVectorTextScheme('topojson://https://example.com/data.topojson')).toBe(
			'https://example.com/data.topojson'
		);
	});

	it('strips kml:// prefix', () => {
		expect(stripVectorTextScheme('kml://https://example.com/data.kml')).toBe(
			'https://example.com/data.kml'
		);
	});

	it('strips gpx:// prefix', () => {
		expect(stripVectorTextScheme('gpx://https://example.com/data.gpx')).toBe(
			'https://example.com/data.gpx'
		);
	});

	it('strips tcx:// prefix', () => {
		expect(stripVectorTextScheme('tcx://https://example.com/data.tcx')).toBe(
			'https://example.com/data.tcx'
		);
	});

	it('returns URL unchanged when no prefix matches', () => {
		expect(stripVectorTextScheme('https://example.com/data')).toBe('https://example.com/data');
		expect(stripVectorTextScheme('unknown://url')).toBe('unknown://url');
	});
});

describe('addVectorTextScheme', () => {
	it('adds topojson:// prefix when format matches', () => {
		expect(addVectorTextScheme('https://example.com/data.topojson')).toBe(
			'topojson://https://example.com/data.topojson'
		);
	});

	it('adds kml:// prefix when format matches', () => {
		expect(addVectorTextScheme('https://example.com/data.kml')).toBe(
			'kml://https://example.com/data.kml'
		);
	});

	it('adds gpx:// prefix when format matches', () => {
		expect(addVectorTextScheme('https://example.com/data.gpx')).toBe(
			'gpx://https://example.com/data.gpx'
		);
	});

	it('adds tcx:// prefix when format matches', () => {
		expect(addVectorTextScheme('https://example.com/data.tcx')).toBe(
			'tcx://https://example.com/data.tcx'
		);
	});

	it('returns URL unchanged when format does not match', () => {
		expect(addVectorTextScheme('https://example.com/data.csv')).toBe(
			'https://example.com/data.csv'
		);
		expect(addVectorTextScheme('https://example.com/unknown')).toBe('https://example.com/unknown');
	});

	it('does not add prefix when URL already has scheme', () => {
		expect(addVectorTextScheme('topojson://https://example.com/data.topojson')).toBe(
			'topojson://https://example.com/data.topojson'
		);
		expect(addVectorTextScheme('kml://https://example.com/data.kml')).toBe(
			'kml://https://example.com/data.kml'
		);
	});

	it('handles query strings correctly', () => {
		expect(addVectorTextScheme('https://example.com/data.gpx?param=1')).toBe(
			'gpx://https://example.com/data.gpx?param=1'
		);
		expect(addVectorTextScheme('https://example.com/data.topojson?x=1#hash')).toBe(
			'topojson://https://example.com/data.topojson?x=1#hash'
		);
	});
});
