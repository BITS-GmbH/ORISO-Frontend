import type { RegistrationStep } from '../registrationSteps';
import { textIn } from '../../journey/journeyModel';
import {
	isAccountBlock,
	processPagesOf,
	withAccountLast,
	type JourneyWithPages,
	type ProcessPage
} from './processPages';
import { processPageStep, stepNameOf } from './ProcessPageStep';
import { hasRealPostcode } from './CentreBlocks';

const checkInOf = (journey: JourneyWithPages) => journey.phases.departure ?? [];

const BLOCK_STEP: Partial<Record<string, string>> = {
	topic: 'topic-selection',
	postcode: 'zipcode',
	agency: 'agency-selection',
	agencyList: 'agency-selection'
};

const STATS_POSTCODE_PAGE = 'page:stats-postcode';

/** The standard page's heading; it also names the page in the stepper. */
const STATS_POSTCODE_TITLE = {
	de: 'Wo wohnen Sie?',
	en: 'Where do you live?',
	fr: 'Où habitez-vous ?',
	ru: 'Где вы живёте?',
	tr: 'Nerede yaşıyorsunuz?',
	ti: 'ኣበይ ትነብሩ?'
};

/** The standard page of "Postleitzahl (Statistik)", where the registration has none of its own. */
const statsPostcodePage = (shownIf?: ProcessPage['shownIf']): ProcessPage => ({
	id: STATS_POSTCODE_PAGE,
	title: {},
	steps: [
		{
			id: 'stats-postcode',
			kind: 'core',
			core: 'postcodeStats',
			title: STATS_POSTCODE_TITLE,
			description: {}
		}
	],
	shownIf
});

/**
 * Where the person's own postcode is asked (ORISO-Frontend#2526): "Beratungsstelle
 * finden" asks it itself, so "Postleitzahl (Statistik)" then goes. Where a link
 * fixed the centre, it is always asked, on a standard page if the registration
 * has no such block. A list of centres without it asks it only when the chosen
 * centre has no postcode to stand in.
 */
const withStatsPostcode = (
	pages: ProcessPage[],
	finderAsked: boolean,
	centreFixed: boolean
): ProcessPage[] => {
	const steps = pages.flatMap((page) => page.steps);
	const hasStats = steps.some((step) => step.core === 'postcodeStats');
	if (finderAsked) {
		return pages.map((page) => ({
			...page,
			steps: page.steps.filter((step) => step.core !== 'postcodeStats')
		}));
	}
	if (hasStats) return pages;
	const extra = centreFixed
		? statsPostcodePage()
		: steps.some((step) => step.core === 'agencyList')
			? statsPostcodePage(
					(data) =>
						Boolean(data.agency) &&
						!hasRealPostcode(data.agency) &&
						!data.postcodeTyped
				)
			: undefined;
	if (!extra) return pages;
	const last = pages[pages.length - 1];
	return last?.steps.some(isAccountBlock)
		? [...pages.slice(0, -1), extra, last]
		: [...pages, extra];
};

/**
 * The registration's steps for a journey: its topic choice stays the
 * platform's own step, every other page becomes one step. A block whose
 * platform step a direct link already answered (its topic, centre or
 * postcode) is left out, and a page left empty by that goes.
 */
export const processSteps = (
	journey: JourneyWithPages,
	platformSteps: RegistrationStep[],
	language: string
): RegistrationStep[] => {
	const present = new Set(platformSteps.map((step) => step.name));
	const kept = (page: ProcessPage): ProcessPage => ({
		...page,
		steps: page.steps.filter((step) => {
			const platform = BLOCK_STEP[step.core ?? ''];
			return !platform || present.has(platform);
		})
	});
	// Names come from the whole process, before a link takes pages away, so a
	// page keeps its name (and with it its address) however it is reached.
	const centreFixed = !present.has('agency-selection');
	const finderAsked =
		!centreFixed &&
		checkInOf(journey).some((step) => step.core === 'agency');
	const named = withStatsPostcode(
		withAccountLast(processPagesOf(journey)),
		finderAsked,
		centreFixed
	).map((page, index) => ({
		page: kept(page),
		name:
			page.id === STATS_POSTCODE_PAGE
				? 'stats-postcode'
				: stepNameOf(page, index)
	}));
	return named
		.filter(({ page }) => page.steps.length > 0)
		.map(({ page, name }) => {
			if (page.steps.length === 1 && page.steps[0].core === 'topic') {
				return platformSteps.find(
					(step) => step.name === 'topic-selection'
				) as RegistrationStep;
			}
			const label =
				textIn(page.title, language) ||
				textIn(page.steps[0]?.title, language);
			return processPageStep(page, name, journey.id, language, label);
		});
};
