// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAgenciesRouted } from './useAgenciesRouted';

const agency = (id: number) => ({ id }) as never;
const rules = [
	{
		id: 'r1',
		when: {
			match: 'all' as const,
			rules: [{ kind: 'topic' as const, topicIds: [31] }]
		},
		agencyIds: [4]
	}
];

describe('useAgenciesRouted', () => {
	it('keeps the routed centres and the same list while nothing changes', () => {
		const list = [agency(4), agency(6)];
		const { result, rerender } = renderHook(
			({ topic }) =>
				useAgenciesRouted(list, rules, { mainTopicId: topic }),
			{ initialProps: { topic: 31 } }
		);
		expect(
			result.current.agencies?.map((a) => (a as { id: number }).id)
		).toEqual([4]);
		const first = result.current.agencies;
		rerender({ topic: 31 });
		expect(result.current.agencies).toBe(first);
		rerender({ topic: 21 });
		expect(result.current.agencies).toBe(list);
	});

	it('falls back to every centre when the rules leave none nearby', () => {
		const { result } = renderHook(() =>
			useAgenciesRouted([agency(6)], rules, { mainTopicId: 31 })
		);
		expect(result.current.matched).toBe(false);
		expect(result.current.agencies).toHaveLength(1);
	});
});
