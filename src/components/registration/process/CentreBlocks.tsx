import * as React from 'react';
import { FC, useContext, useEffect, useMemo, useState } from 'react';
import {
	Box,
	FormControlLabel,
	Radio,
	RadioGroup,
	Typography
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { RegistrationContext, RegistrationData } from '../../../globalState';
import { UrlParamsContext } from '../../../globalState/provider/UrlParamsProvider';
import { apiAgencySelection } from '../../../api';
import type { AgencyDataInterface } from '../../../globalState/interfaces';
import { useAppConfig } from '../../../hooks/useAppConfig';
import { OrisoTextField } from '../../form/OrisoTextField';
import { textIn, type JourneyStep } from '../../journey/journeyModel';
import {
	registrationScreenIntroSx,
	registrationScreenTitleSx
} from '../registrationDesign/registrationDesign';
import { useAgenciesRouted } from './useAgenciesRouted';
import { useAgenciesSpeaking } from './useAgenciesSpeaking';

type OnChange = React.Dispatch<React.SetStateAction<Partial<RegistrationData>>>;

interface BlockProps {
	step: JourneyStep;
	language: string;
	onChange: OnChange;
}

/** `00000` belongs to the anonymous Live Chat guest; a registration never sends it. */
export const isPersonPostcode = (value: string) =>
	/^[0-9]{5}$/.test(value) && value !== '00000';

export const hasRealPostcode = (agency?: { postcode?: string | null }) =>
	typeof agency?.postcode === 'string' && isPersonPostcode(agency.postcode);

const useReady = (ready: boolean) => {
	const { setDisabledNextButton } = useContext(RegistrationContext);
	useEffect(() => {
		setDisabledNextButton?.(!ready);
	}, [ready, setDisabledNextButton]);
};

/**
 * "Postleitzahl (Statistik)": the person's own postcode, for the statistics.
 * It finds and filters nothing; on a centre's own link the enquiry stays with
 * that centre whatever is entered (ORISO-Frontend#2526).
 */
export const StatsPostcode: FC<BlockProps> = ({ step, language, onChange }) => {
	const { t } = useTranslation();
	const { registrationData } = useContext(RegistrationContext);
	const { agency: linkAgency } = useContext(UrlParamsContext);
	const [value, setValue] = useState(
		registrationData?.postcodeTyped ? (registrationData.zipcode ?? '') : ''
	);
	const valid = isPersonPostcode(value);
	useReady(valid);
	useEffect(() => {
		if (valid) onChange({ zipcode: value, postcodeTyped: true });
	}, [onChange, valid, value]);
	const title =
		textIn(step.title, language) || t('registration.statsPostcode.title');
	const centre = linkAgency?.name ?? registrationData?.agency?.name;
	return (
		<Box
			sx={{ display: 'grid', gap: 1.5 }}
			data-cy="registration-stats-postcode"
		>
			<Typography component="h2" sx={registrationScreenTitleSx}>
				{title}
			</Typography>
			<Typography sx={registrationScreenIntroSx}>
				{linkAgency && centre
					? t('registration.statsPostcode.stays', { centre })
					: textIn(step.description, language)}
			</Typography>
			<OrisoTextField
				value={value}
				onChange={(event) =>
					setValue(event.target.value.replace(/\D/g, '').slice(0, 5))
				}
				placeholder={t('registration.statsPostcode.placeholder')}
				inputProps={{
					'inputMode': 'numeric',
					'aria-label': title,
					'data-cy': 'registration-stats-postcode-input'
				}}
				sx={{ width: 160 }}
			/>
		</Box>
	);
};

/**
 * "Beratungsstellen-Liste": the topic's centres without a postcode, e.g. for
 * nationwide or online counselling (ORISO-Frontend#2526).
 */
export const AgencyList: FC<BlockProps> = ({ step, language, onChange }) => {
	const { t } = useTranslation();
	const settings = useAppConfig();
	const { registrationData, registrationConsultingType, processAgencyRules } =
		useContext(RegistrationContext);
	const topicId = registrationData?.mainTopic?.id;
	const [loaded, setLoaded] = useState<AgencyDataInterface[]>();
	const scope = step.agencyList?.scope ?? 'all';
	const autoSelectSingle = step.agencyList?.autoSelectSingle ?? true;

	useEffect(() => {
		if (topicId === undefined) return undefined;
		const abort = new AbortController();
		apiAgencySelection(
			{
				topicId,
				consultingType:
					registrationConsultingType?.id ??
					settings?.registration?.defaultConsultingTypeId ??
					1
			},
			abort.signal
		)
			.then((agencies) => setLoaded(agencies ?? []))
			.catch(() => setLoaded([]));
		return () => abort.abort();
	}, [
		topicId,
		registrationConsultingType?.id,
		settings?.registration?.defaultConsultingTypeId
	]);

	const inScope = useMemo(
		() =>
			loaded?.filter(
				(agency) => scope === 'all' || !hasRealPostcode(agency)
			),
		[loaded, scope]
	);
	const { agencies: routed } = useAgenciesRouted(
		inScope,
		processAgencyRules,
		registrationData ?? {}
	);
	const { agencies } = useAgenciesSpeaking(
		routed,
		registrationData?.counsellingLanguage
	);
	const [chosenId, setChosenId] = useState<number | undefined>(
		registrationData?.agency?.id
	);
	const single =
		autoSelectSingle && agencies?.length === 1 ? agencies[0] : undefined;
	const chosen = single ?? agencies?.find((agency) => agency.id === chosenId);
	useReady(chosen !== undefined);
	useEffect(() => {
		if (!chosen) return;
		const keepTyped = registrationData?.postcodeTyped;
		onChange({
			agency: chosen,
			...(keepTyped || !hasRealPostcode(chosen)
				? {}
				: { zipcode: chosen.postcode as string })
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps -- only the chosen centre changes it
	}, [chosen?.id, onChange]);

	const title = textIn(step.title, language);
	return (
		<Box
			sx={{ display: 'grid', gap: 1 }}
			data-cy="registration-agency-list"
		>
			{title && (
				<Typography component="h2" sx={registrationScreenTitleSx}>
					{title}
				</Typography>
			)}
			{agencies === undefined && (
				<Typography sx={registrationScreenIntroSx}>
					{t('registration.agencyList.loading')}
				</Typography>
			)}
			{agencies?.length === 0 && (
				<Typography sx={registrationScreenIntroSx}>
					{t('registration.agencyList.none')}
				</Typography>
			)}
			{single ? (
				<Typography data-cy="registration-agency-list-single">
					{t('registration.agencyList.single', {
						centre: single.name
					})}
				</Typography>
			) : (
				<>
					{textIn(step.description, language) && (
						<Typography sx={registrationScreenIntroSx}>
							{textIn(step.description, language)}
						</Typography>
					)}
					<RadioGroup
						value={chosenId ?? ''}
						onChange={(event) =>
							setChosenId(Number(event.target.value))
						}
					>
						{(agencies ?? []).map((agency) => (
							<FormControlLabel
								key={agency.id}
								value={agency.id}
								control={<Radio />}
								label={agency.name}
							/>
						))}
					</RadioGroup>
				</>
			)}
		</Box>
	);
};
