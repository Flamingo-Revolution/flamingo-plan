/** Municipality education indicators, from the INSTAT source CSV. */
import { csvRows } from '../csv.ts';
import educationCsv from '../../../data/sources/instat/education-municipal-2023-2024.csv?raw';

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

const n = (value: string) => Number(value);

const educationRows: EducationStats[] = csvRows(educationCsv, 'education-municipal-2023-2024.csv').map((r) => ({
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

