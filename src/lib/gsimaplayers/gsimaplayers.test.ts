import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayerConfigEntry } from '../layer-config';
import { GSIMapLayers } from './gsimaplayers';

function jsonResponse(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

beforeEach(() => {
	vi.spyOn(console, 'debug').mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('GSIMapLayers', () => {
	it('loads layers, resolves relative URLs and fills the default attribution', async () => {
		const rootUrl = 'https://example.test/layers/root.json';
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				jsonResponse({
					layers: [
						{
							type: 'Layer',
							id: 'relative',
							title: 'Relative',
							url: 'tiles/{z}/{x}/{y}.png'
						},
						{
							type: 'Layer',
							id: 'absolute',
							title: 'Absolute',
							url: 'https://other.test/{z}/{x}/{y}.png',
							attribution: 'Custom'
						}
					]
				})
			)
		);

		const layers = new GSIMapLayers();
		await layers.load([{ url: rootUrl }]);

		expect(layers.getGroup().entries).toEqual([
			{
				type: 'Layer',
				id: 'relative',
				title: 'Relative',
				url: 'https://maps.gsi.go.jp/layers_txt/tiles/%7Bz%7D/%7Bx%7D/%7By%7D.png',
				attribution: '国土地理院'
			},
			{
				type: 'Layer',
				id: 'absolute',
				title: 'Absolute',
				url: 'https://other.test/{z}/{x}/{y}.png',
				attribution: 'Custom'
			}
		]);
		expect(layers.getGroup('Custom group').title).toBe('Custom group');
	});

	it('loads nested group src once and ignores circular references', async () => {
		const rootUrl = 'https://example.test/layers/root.json';
		const subUrl = 'https://example.test/layers/sub.json';
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url === rootUrl) {
				return jsonResponse({
					layers: [{ type: 'LayerGroup', title: 'Outer', src: 'sub.json', entries: [] }]
				});
			}
			if (url === subUrl) {
				return jsonResponse({
					layers: [
						{
							type: 'Layer',
							id: 'nested',
							title: 'Nested',
							url: 'https://example.test/{z}/{x}/{y}.png'
						},
						{ type: 'LayerGroup', title: 'Circular', src: 'sub.json', entries: [] }
					]
				});
			}
			throw new Error(`Unexpected fetch: ${url}`);
		});
		vi.stubGlobal('fetch', fetchMock);

		const layers = new GSIMapLayers();
		await layers.load([{ url: rootUrl }]);

		expect(fetchMock).toHaveBeenCalledTimes(2);
		const outer = layers.getGroup().entries[0];
		expect(outer?.type).toBe('LayerGroup');
		if (outer?.type === 'LayerGroup') {
			expect(outer.entries).toHaveLength(2);
			expect(outer.entries[0]).toMatchObject({ id: 'nested', type: 'Layer' });
		}
	});

	it('skips failed responses and invalid JSON while loading valid sources', async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.endsWith('/failed.json')) return new Response('', { status: 500 });
			if (url.endsWith('/invalid.json')) return new Response('not json', { status: 200 });
			return jsonResponse({
				layers: [
					{
						type: 'Layer',
						id: 'ok',
						title: 'OK',
						url: 'https://example.test/{z}/{x}/{y}.png'
					}
				]
			});
		});
		vi.stubGlobal('fetch', fetchMock);

		const layers = new GSIMapLayers();
		await layers.load([
			{ url: 'https://example.test/failed.json' },
			{ url: 'https://example.test/invalid.json' },
			{ url: 'https://example.test/valid.json' }
		]);

		expect(layers.getGroup().entries).toHaveLength(1);
		expect(layers.getGroup().entries[0]).toMatchObject({ id: 'ok', attribution: '国土地理院' });
	});

	it('recursively filters entries with the supplied conversion function', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				jsonResponse({
					layers: [
						{
							type: 'LayerGroup',
							title: 'Group',
							entries: [
								{ type: 'Layer', id: 'drop', title: 'Drop', url: 'https://example.test/a' },
								{ type: 'Layer', id: 'keep', title: 'Keep', url: 'https://example.test/b' }
							]
						}
					]
				})
			)
		);

		const layers = new GSIMapLayers();
		await layers.load([{ url: 'https://example.test/root.json' }], (entry: LayerConfigEntry) =>
			entry.type === 'Layer' && entry.id === 'drop' ? undefined : entry
		);

		const group = layers.getGroup().entries[0];
		expect(group?.type).toBe('LayerGroup');
		if (group?.type === 'LayerGroup') {
			expect(
				group.entries.map((entry: LayerConfigEntry) => entry.type === 'Layer' && entry.id)
			).toEqual(['keep']);
		}
	});
});
