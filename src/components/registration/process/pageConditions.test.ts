import { describe, expect, it } from 'vitest';
import {
	allowedAgencyIds,
	answersOfShownSteps,
	conditionHolds,
	type ConditionRule
} from './pageConditions';

const answered = (choices: string[]) => ({
	processAnswers: {
		s1: { questions: { q1: { choices } }, ratings: {} }
	}
});

const one = (rule: ConditionRule) => ({ match: 'all' as const, rules: [rule] });

describe('page conditions', () => {
	it('always shows a page without one', () => {
		expect(conditionHolds(undefined, {})).toBe(true);
		expect(conditionHolds({ match: 'all', rules: [] }, {})).toBe(true);
	});

	it('reads the main topic, from the topic or its id', () => {
		const condition = one({ kind: 'topic', topicIds: [21, 24] });
		expect(conditionHolds(condition, { mainTopic: { id: 24 } })).toBe(true);
		expect(conditionHolds(condition, { mainTopicId: 21 })).toBe(true);
		expect(conditionHolds(condition, { mainTopic: { id: 31 } })).toBe(
			false
		);
		expect(conditionHolds(condition, {})).toBe(false);
	});

	it('reads the ticked topics', () => {
		const condition = one({ kind: 'topics', topicIds: [31] });
		expect(conditionHolds(condition, { topicIds: [21, 31] })).toBe(true);
		expect(conditionHolds(condition, { topicIds: [21] })).toBe(false);
	});

	it('reads the chosen options of an earlier question', () => {
		const condition = one({
			kind: 'answer',
			stepId: 's1',
			questionId: 'q1',
			optionIds: ['o2', 'o3']
		});
		expect(conditionHolds(condition, answered(['o2']))).toBe(true);
		expect(conditionHolds(condition, answered(['o1']))).toBe(false);
		expect(conditionHolds(condition, {})).toBe(false);
	});

	it('needs all rules or any rule, as the page says', () => {
		const rules: ConditionRule[] = [
			{ kind: 'topic', topicIds: [21] },
			{
				kind: 'answer',
				stepId: 's1',
				questionId: 'q1',
				optionIds: ['o2']
			}
		];
		const data = { mainTopicId: 21, ...answered(['o1']) };
		expect(conditionHolds({ match: 'all', rules }, data)).toBe(false);
		expect(conditionHolds({ match: 'any', rules }, data)).toBe(true);
	});

	it('drops the answers of hidden steps', () => {
		const answers = {
			shown: { questions: {}, ratings: {} },
			hidden: { questions: {}, ratings: {} }
		};
		expect(
			Object.keys(answersOfShownSteps(answers, new Set(['shown'])) ?? {})
		).toEqual(['shown']);
	});
});

describe('agency routing rules', () => {
	const rule = (topicIds: number[], agencyIds: number[]) => ({
		id: `r${agencyIds.join('')}`,
		when: {
			match: 'all' as const,
			rules: [{ kind: 'topic' as const, topicIds }]
		},
		agencyIds
	});

	it('allows every centre while no rule holds', () => {
		expect(
			allowedAgencyIds([rule([31], [4])], { mainTopicId: 21 })
		).toBeUndefined();
		expect(allowedAgencyIds(undefined, {})).toBeUndefined();
	});

	it('narrows to the centres of the holding rules, together', () => {
		const rules = [rule([31], [4, 5]), rule([31, 21], [5, 6])];
		expect(allowedAgencyIds(rules, { mainTopicId: 31 })).toEqual([5]);
		expect(allowedAgencyIds(rules, { mainTopicId: 21 })).toEqual([5, 6]);
	});
});
