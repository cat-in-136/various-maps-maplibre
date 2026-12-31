import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPmtilesProtocol } from './maplibre-pmtiles-protocol';

type PmTilesAction = (params: { url: string }, controller: AbortController) => Promise<unknown>;

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('PMTiles protocol', () => {
	it('rejects malformed tile URLs before making a network request', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		const action = getPmtilesProtocol() as unknown as PmTilesAction;

		await expect(action({ url: 'pmtiles://invalid' }, new AbortController())).rejects.toThrow(
			'Invalid PMTiles protocol URL'
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('creates a distinct protocol action for each call', () => {
		expect(getPmtilesProtocol()).not.toBe(getPmtilesProtocol());
	});
});
