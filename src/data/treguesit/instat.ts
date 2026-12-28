/** Municipality education indicators and health aggregates transcribed from the INSTAT source CSVs. */
import educationCsv from '../../../data/sources/instat/education-municipal-2023-2024.csv?raw';
import primaryHealthCsv from '../../../data/sources/instat/health-primary-care-prefectures-2023.csv?raw';
import hospitalsCsv from '../../../data/sources/instat/health-hospitals-prefectures-2023.csv?raw';
import healthNationalCsv from '../../../data/sources/instat/health-national-2025.csv?raw';

export interface EducationStats {
  slug: string;
  municipality: string;
  kindergartenChildren: number;
  nineYearPupils: number;
  classSizeNineYear: number;
  pupilsPerTeacherNineYear: number;
  upperSecondaryPupils: number;
  gymnasiumPct: number;
  orientedGymnasiumPct: number;
  vocationalPct: number;
}

const table = (csv: string) => {
  const [head, ...lines] = csv.trim().replace(/^\uFEFF/, '').split(/\r?\n/);
  const headers = head.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((value, i) => [headers[i], value])));
};
const n = (value: string) => Number(value);

const educationRows: EducationStats[] = table(educationCsv).map((r) => ({
  slug: r.slug,
  municipality: r.municipality,
  kindergartenChildren: n(r.children_in_kindergartens),
  nineYearPupils: n(r.pupils_in_9_year_education),
  classSizeNineYear: n(r.class_size_9_year),
  pupilsPerTeacherNineYear: n(r.pupils_per_teacher_9_year),
  upperSecondaryPupils: n(r.pupils_upper_secondary),
  gymnasiumPct: n(r.gymnasium_pct),
  orientedGymnasiumPct: n(r.oriented_gymnasium_pct),
  vocationalPct: n(r.vocational_pct),
}));

export const educationStatsByCity = new Map(educationRows.map((r) => [r.slug, r]));
export const educationStatsOf = (slug: string) => educationStatsByCity.get(slug);

export const primaryHealthByPrefecture = table(primaryHealthCsv).map((r) => ({
  prefecture: r.prefecture,
  healthCenters: n(r.health_centers),
  primaryCareDoctors: n(r.primary_care_doctors),
  primaryCareNurses: n(r.primary_care_nurses),
}));

export const hospitalsByPrefecture = table(hospitalsCsv).map((r) => ({
  prefecture: r.prefecture,
  hospitals: n(r.hospitals),
  beds: n(r.hospital_beds),
}));

export const healthNational2025 = table(healthNationalCsv).map((r) => ({
  year: n(r.year), indicator: r.indicator, value: n(r.value), unit: r.unit,
}));
