import { describe, expect, it } from 'vitest';

const styleFiles = import.meta.glob('./static/assets/map-data/*.json', {
	eager: true,
	query: '?raw',
	import: 'default'
}) as Record<string, string>;

describe('static style and overlay JSON', () => {
	it('contains parseable style JSON with layers and sources', () => {
		expect(Object.keys(styleFiles).length).toBeGreaterThan(0);
		for (const [file, raw] of Object.entries(styleFiles)) {
			const style = JSON.parse(raw) as {
				version?: unknown;
				sources?: unknown;
				layers?: unknown;
			};
			expect(style.version, file).toBe(8);
			expect(Array.isArray(style.layers), file).toBe(true);
			expect(style.sources !== null && typeof style.sources === 'object', file).toBe(true);
		}
	});

	it('does not contain duplicate layer IDs within a style', () => {
		for (const [file, raw] of Object.entries(styleFiles)) {
			const style = JSON.parse(raw) as {
				layers: Array<{ id?: unknown }>;
			};
			const ids = style.layers.map((layer) => layer.id).filter((id) => typeof id === 'string');
			const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
			expect([...new Set(duplicates)], file).toEqual([]);
		}
	});
});
