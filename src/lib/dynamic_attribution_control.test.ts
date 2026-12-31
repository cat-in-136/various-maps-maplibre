import { describe, expect, it, vi } from 'vitest';
import { DynamicAttributionControl } from './dynamic_attribution_control';

type ControlInternals = {
	_map: unknown;
	_updateAttributions: () => void;
	_updateData: (event: unknown) => void;
};

function createControl() {
	const control = new DynamicAttributionControl({});
	const internals = control as unknown as ControlInternals;
	const updateAttributions = vi.fn();
	internals._updateAttributions = updateAttributions;
	return { control, internals, updateAttributions };
}

describe('DynamicAttributionControl', () => {
	it('updates and emits only for source metadata, style and terrain events', () => {
		const { control, internals, updateAttributions } = createControl();
		const map = { id: 'map' };
		internals._map = map;
		const listener = vi.fn();
		control.on('attributionwillupdate', listener);

		const event = { type: 'sourcedata', sourceDataType: 'metadata' };
		internals._updateData(event);

		expect(updateAttributions).toHaveBeenCalledTimes(1);
		expect(listener).toHaveBeenCalledTimes(1);
		expect(listener.mock.calls[0][0]).toMatchObject({
			type: 'attributionwillupdate',
			map,
			attributionControl: control,
			originalEvent: event
		});

		for (const triggeringEvent of [{ type: 'styledata', dataType: 'style' }, { type: 'terrain' }]) {
			internals._updateData(triggeringEvent);
		}
		expect(updateAttributions).toHaveBeenCalledTimes(3);
		expect(listener).toHaveBeenCalledTimes(3);
	});

	it('does not update for irrelevant events', () => {
		const { control, internals, updateAttributions } = createControl();
		const listener = vi.fn();
		control.on('attributionwillupdate', listener);

		internals._updateData({ type: 'sourcedata', sourceDataType: 'content' });
		internals._updateData({ type: 'styledata', dataType: 'other' });
		internals._updateData({ type: 'other' });

		expect(updateAttributions).not.toHaveBeenCalled();
		expect(listener).not.toHaveBeenCalled();
	});

	it('provides the standard event subscription methods', () => {
		const { control, updateAttributions } = createControl();

		const listener = vi.fn();
		control.on('custom', listener);
		expect(control.listens('custom')).toBe(true);
		control.fire('custom', { value: 1 });
		expect(listener).toHaveBeenCalledTimes(1);
		expect(listener.mock.calls[0][0]).toMatchObject({ type: 'custom', value: 1 });

		control.off('custom', listener);
		expect(control.listens('custom')).toBe(false);
		control.fire('custom');
		expect(listener).toHaveBeenCalledTimes(1);

		const onceListener = vi.fn();
		control.once('once', onceListener);
		control.fire('once');
		control.fire('once');
		expect(onceListener).toHaveBeenCalledTimes(1);

		control.updateAttributions();
		expect(updateAttributions).toHaveBeenCalledTimes(1);
	});
});
