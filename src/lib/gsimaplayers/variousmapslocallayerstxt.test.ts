import { afterEach, describe, expect, it, vi } from 'vitest';
import { AncientLayers, OthersLayers } from './variousmapslocallayerstxt';

function jsonResponse(body: unknown) {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('local layer text loaders', () => {
	for (const [Loader, title] of [
		[AncientLayers, '古地図'],
		[OthersLayers, 'その他の外部地図']
	] as const) {
		it(`loads layers and keeps the ${title} group title`, async () => {
			const fetchMock = vi.fn(async () =>
				jsonResponse({
					layers: [
						{
							type: 'Layer',
							id: 'local',
							title: 'Local',
							url: 'https://example.test/{z}/{x}/{y}.png'
						}
					]
				})
			);
			vi.stubGlobal('fetch', fetchMock);

			const loader = new Loader();
			await loader.load();

			expect(fetchMock).toHaveBeenCalledTimes(1);
			expect(loader.getGroup().title).toBe(title);
			expect(loader.getGroup().entries).toEqual([
				expect.objectContaining({ id: 'local', attribution: '国土地理院' })
			]);
		});
	}
});
