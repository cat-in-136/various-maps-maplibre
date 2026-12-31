import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	addVectorTextScheme,
	getFormatFromScheme,
	getVectorTextFormat,
	hasVectorTextScheme,
	parseGpxTrackPoints,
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

// Minimal DOM tree used to exercise parseGpxTrackPoints in the node test environment.
class FakeElement {
	localName: string;
	tagName: string;
	children: FakeElement[];
	private text: string;
	private attrs: Record<string, string>;

	constructor(
		name: string,
		options: { attrs?: Record<string, string>; children?: FakeElement[]; text?: string } = {}
	) {
		this.tagName = name;
		this.localName = name.includes(':') ? name.slice(name.indexOf(':') + 1) : name;
		this.attrs = options.attrs ?? {};
		this.children = options.children ?? [];
		this.text = options.text ?? '';
	}

	get textContent(): string {
		if (this.children.length > 0) {
			return this.children.map((child) => child.textContent).join('');
		}
		return this.text;
	}

	getAttribute(name: string): string | null {
		return name in this.attrs ? this.attrs[name] : null;
	}
}

function parseWithRoot(root: FakeElement) {
	class FakeDOMParser {
		parseFromString() {
			return { documentElement: root } as unknown as Document;
		}
	}
	vi.stubGlobal('DOMParser', FakeDOMParser);
	return parseGpxTrackPoints('<gpx/>');
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('parseGpxTrackPoints', () => {
	it('extracts coordinates, direct children and nested extension values', () => {
		const root = new FakeElement('gpx:gpx', {
			children: [
				new FakeElement('gpx:trk', {
					children: [
						new FakeElement('gpx:trkseg', {
							children: [
								new FakeElement('gpx:trkpt', {
									attrs: { lat: '35.6812', lon: '139.7671' },
									children: [
										new FakeElement('ele', { text: '45.2' }),
										new FakeElement('time', { text: '2024-01-01T08:00:00Z' }),
										new FakeElement('extensions', {
											children: [
												new FakeElement('gpxtpx:TrackPointExtension', {
													children: [
														new FakeElement('gpxtpx:hr', { text: '142' }),
														new FakeElement('gpxtpx:cad', { text: '85' })
													]
												}),
												new FakeElement('power', { text: '200' })
											]
										})
									]
								})
							]
						})
					]
				})
			]
		});

		expect(parseWithRoot(root)).toEqual([
			{
				lon: 139.7671,
				lat: 35.6812,
				ele: 45.2,
				time: '2024-01-01T08:00:00Z',
				hr: 142,
				cad: 85,
				power: 200
			}
		]);
	});

	it('skips track points with missing or invalid coordinates', () => {
		const makeTrkpt = (attrs: Record<string, string>) =>
			new FakeElement('trkpt', { attrs, children: [new FakeElement('ele', { text: '10' })] });
		const root = new FakeElement('gpx', {
			children: [
				new FakeElement('trk', {
					children: [
						new FakeElement('trkseg', {
							children: [
								makeTrkpt({ lat: '35.0' }),
								makeTrkpt({ lon: '139.0' }),
								makeTrkpt({ lat: '', lon: '139.0' }),
								makeTrkpt({ lat: 'abc', lon: '139.0' }),
								makeTrkpt({ lat: '35.0', lon: '139.0' })
							]
						})
					]
				})
			]
		});

		expect(parseWithRoot(root)).toEqual([{ lon: 139, lat: 35, ele: 10 }]);
	});

	it('collects track points from multiple tracks and segments', () => {
		const trkpt = (lat: string, lon: string) => new FakeElement('trkpt', { attrs: { lat, lon } });
		const root = new FakeElement('gpx', {
			children: [
				new FakeElement('trk', {
					children: [
						new FakeElement('trkseg', { children: [trkpt('1', '2')] }),
						new FakeElement('trkseg', { children: [trkpt('3', '4')] })
					]
				}),
				new FakeElement('trk', {
					children: [new FakeElement('trkseg', { children: [trkpt('5', '6')] })]
				})
			]
		});

		expect(parseWithRoot(root)).toEqual([
			{ lon: 2, lat: 1 },
			{ lon: 4, lat: 3 },
			{ lon: 6, lat: 5 }
		]);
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
