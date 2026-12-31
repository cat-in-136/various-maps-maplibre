import type * as maplibregl from 'maplibre-gl';
import { describe, expect, it } from 'vitest';
import {
	createStyleSwapOption,
	isLayer,
	isLayerGroup,
	isLayerTextJson,
	isMapStyleJson,
	type Layer,
	type LayerConfigEntry
} from './layer-config';

const baseLayer: Layer = {
	type: 'Layer',
	id: 'sample',
	title: 'Sample',
	url: 'https://example.test/style.json'
};

describe('layer config guards', () => {
	it('distinguishes layers and layer groups', () => {
		const group: LayerConfigEntry = { type: 'LayerGroup', title: 'Group', entries: [baseLayer] };
		expect(isLayer(baseLayer)).toBe(true);
		expect(isLayer(group)).toBe(false);
		expect(isLayerGroup(group)).toBe(true);
		expect(isLayerGroup(undefined)).toBe(false);
	});

	it('accepts only objects with the required style members', () => {
		expect(isMapStyleJson({ version: 8, sources: {}, layers: [] })).toBe(true);
		expect(isMapStyleJson(null)).toBe(false);
		expect(isMapStyleJson({ version: 7, sources: {}, layers: [] })).toBe(false);
		expect(isMapStyleJson({ version: 8, sources: {} })).toBe(false);
	});

	it('validates layer text JSON entries', () => {
		expect(isLayerTextJson({ layers: [baseLayer] })).toBe(true);
		expect(isLayerTextJson({ layers: [{ type: 'LayerGroup', title: 'g', entries: [] }] })).toBe(
			true
		);
		expect(isLayerTextJson({ layers: [{ type: 'Unknown' }] })).toBe(false);
		expect(isLayerTextJson({ layers: 'not-an-array' })).toBe(false);
		expect(isLayerTextJson(null)).toBe(false);
	});
});

describe('createStyleSwapOption', () => {
	it('evaluates transformStyleByExpression and preserves diff', () => {
		const layer: Layer = {
			...baseLayer,
			styleSwapOptions: {
				diff: true,
				transformStyleByExpression: ['get', 'name', ['var', 'next']]
			}
		};
		const option = createStyleSwapOption(layer);
		const previous = { name: 'previous' } as unknown as maplibregl.StyleSpecification;
		const next = { name: 'next' } as unknown as maplibregl.StyleSpecification;

		expect(option.diff).toBe(true);
		expect(option.transformStyle?.(previous, next)).toBe(next.name);
	});

	it('returns the original options when no expression is present', () => {
		const options = { diff: false };
		const layer: Layer = { ...baseLayer, styleSwapOptions: options };
		expect(createStyleSwapOption(layer)).toBe(options);
		expect(createStyleSwapOption(baseLayer)).toEqual({});
	});
});
