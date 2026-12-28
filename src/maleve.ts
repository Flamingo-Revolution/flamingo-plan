/**
 * The Mountain Package layer (public/data/paketa-e-maleve.geojson, see data/sources/paketa-e-maleve/README.md): its colours by
 * hectares in declared zones, and its tooltip. Shared by the national map and /planifikojme/.
 */
export const maleveSteps: { from: number; color: string; label: string }[] = [
  { from: 0, color: '#d8a64a', label: 'nën 1 000 ha' },
  { from: 1000, color: '#b98026', label: '1 000–5 000' },
  { from: 5000, color: '#935f10', label: '5 000–15 000' },
  { from: 15000, color: '#6b4207', label: '15 000–30 000' },
  { from: 30000, color: '#3f2502', label: 'mbi 30 000 ha' },
];
export const maleveColor = (ha: number) => maleveSteps.findLast((s) => ha >= s.from)!.color;

export interface Maleve { name: string; ha: number; rreth: boolean; pjesa: number; vendimi: string; shtuar: string }
const number = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
const share = (x: number) => (x < 1 ? 'nën 1%' : x >= 99 ? 'pothuajse e gjithë bashkia' : `rreth ${Math.round(x)}%`);
/** The lines under the name: how much, what part of the bashki, and by which decision. */
export const maleveTip = (p: Maleve) =>
  `Paketa e Maleve: <b>${p.rreth ? 'mbi ' : ''}${number(p.ha)} ha</b> në zona të shpallura (${share(p.pjesa)}${p.pjesa < 99 ? ' e bashkisë' : ''})`
  + `<br>Shpallur nga qeveria, me kërkesë të bashkisë: ${p.vendimi}${p.shtuar ? `; zona të tjera më ${p.shtuar}` : ''}`;
