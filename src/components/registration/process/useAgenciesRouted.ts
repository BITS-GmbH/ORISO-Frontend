import { useMemo } from 'react';
import type { AgencyDataInterface } from '../../../globalState/interfaces';
import {
	allowedAgencyIds,
	type AgencyRule,
	type ConditionData
} from './pageConditions';

/**
 * The centres the process's routing rules allow for the answers given. When
 * the rules leave none nearby, all of them, with `matched` false, so the
 * person is never left without a centre.
 */
export const useAgenciesRouted = (
	agencies: AgencyDataInterface[] | undefined,
	rules: AgencyRule[] | undefined,
	data: ConditionData
) => {
	const allowed = allowedAgencyIds(rules, data);
	const key = allowed?.join(',');
	return useMemo(() => {
		if (!agencies || allowed === undefined) {
			return { agencies, matched: true };
		}
		const routed = agencies.filter((agency) => allowed.includes(agency.id));
		return routed.length > 0
			? { agencies: routed, matched: true }
			: { agencies, matched: false };
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names the allowed centres
	}, [agencies, key]);
};
