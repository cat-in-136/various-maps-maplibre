import { describe, expect, it } from 'vitest';
import { PetitLogic } from './petitlogic';

const logic = new PetitLogic();

describe('PetitLogic', () => {
	it('returns primitives and evaluates arithmetic', () => {
		expect(logic.evaluate(42)).toBe(42);
		expect(logic.evaluate(['+'])).toBe(0);
		expect(logic.evaluate(['*'])).toBe(1);
		expect(logic.evaluate(['+', 1, 2, 3])).toBe(6);
		expect(logic.evaluate(['*', 2, 3, 4])).toBe(24);
		expect(logic.evaluate(['-', 10, 4])).toBe(6);
		expect(logic.evaluate(['-', 4])).toBe(-4);
		expect(logic.evaluate(['/', 9, 2])).toBe(4.5);
	});

	it('evaluates comparisons and logical operators', () => {
		expect(logic.evaluate(['==', 1, 1])).toBe(true);
		expect(logic.evaluate(['!=', 1, 2])).toBe(true);
		expect(logic.evaluate(['>', 3, 2])).toBe(true);
		expect(logic.evaluate(['<', 3, 2])).toBe(false);
		expect(logic.evaluate(['>=', 2, 2])).toBe(true);
		expect(logic.evaluate(['<=', 2, 1])).toBe(false);
		expect(logic.evaluate(['!', 0])).toBe(true);
		expect(logic.evaluate(['all', true, 1, 'x'])).toBe(true);
		expect(logic.evaluate(['any', false, 0, 'x'])).toBe(true);
	});

	it('supports case, match, let and var', () => {
		expect(logic.evaluate(['case', false, 'a', true, 'b', 'c'])).toBe('b');
		expect(logic.evaluate(['case', false, 'a', 'c'])).toBe('c');
		expect(logic.evaluate(['match', 'b', 'a', 1, ['b', 'c'], 2, 3])).toBe(2);
		expect(logic.evaluate(['match', 'z', 'a', 1, 3])).toBe(3);
		expect(
			logic.evaluate([
				'let',
				'x',
				2,
				'y',
				['*', ['var', 'x'], 3],
				['+', ['var', 'x'], ['var', 'y']]
			])
		).toBe(8);
	});

	it('does not leak let bindings into the outer environment', () => {
		const env = { x: 1 };
		expect(logic.evaluate(['let', 'x', 2, ['var', 'x']], env)).toBe(2);
		expect(env.x).toBe(1);
	});

	it('handles coercion, arrays, strings and objects', () => {
		expect(logic.evaluate(['literal', { a: 1 }])).toEqual({ a: 1 });
		expect(logic.evaluate(['typeof', 'x'])).toBe('string');
		expect(logic.evaluate(['string', 12])).toBe('12');
		expect(logic.evaluate(['number', '12.5'])).toBe(12.5);
		expect(logic.evaluate(['boolean', 0])).toBe(false);
		expect(logic.evaluate(['at', 1, ['literal', ['a', 'b', 'c']]])).toBe('b');
		expect(logic.evaluate(['in', 'b', ['literal', ['a', 'b']]])).toBe(true);
		expect(logic.evaluate(['index-of', 'b', 'abc'])).toBe(1);
		expect(logic.evaluate(['slice', 1, 3, 'abcd'])).toBe('bc');
		expect(logic.evaluate(['length', ['literal', [1, 2, 3]]])).toBe(3);
		expect(logic.evaluate(['replace', 'a', 'g', 'x', 'banana'])).toBe('bxnxnx');
	});

	it('reads, checks and writes nested object paths', () => {
		const target = { a: { b: 1 } };
		expect(logic.evaluate(['get', ['a', 'b'], target])).toBe(1);
		expect(logic.evaluate(['has', ['a', 'b'], target])).toBe(true);
		expect(logic.evaluate(['has', ['a', 'missing'], target])).toBe(false);
		expect(logic.evaluate(['set', ['a', 'c'], 2, target])).toEqual({ a: { b: 1, c: 2 } });
		expect(logic.evaluate(['set', ['x', 'y'], 3, target])).toEqual({
			a: { b: 1, c: 2 },
			x: { y: 3 }
		});
	});

	it('throws for an unknown operator', () => {
		expect(() => logic.evaluate(['unknown-op'])).toThrow('Unknown operator: unknown-op');
	});
});
