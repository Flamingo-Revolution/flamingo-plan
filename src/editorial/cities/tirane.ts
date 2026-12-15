/**
 * Editorial content for Tiranë that is not in the Google Sheet. The plan (program, extra commitments, unit notes and
 * interventions), candidates (with careers) and scandals are written in the team's Google Sheet instead
 * (see scripts/editorial.ts).
 * Copy this file to src/editorial/cities/<slug>.ts for another city (the slug is the
 * city's URL: durres, shkoder, vlore…). Everything is optional: leave a field out and the page shows it as in
 * preparation. Unit slugs are those in the URLs of /tirane/programi/<unit>/ (njesia-1 … njesia-11, kashar, dajt…).
 *
 * Rules for this file:
 * - Facts about people (elections, pledges) need a public source. Elections and pledges without a source URL are not
 *   published. Candidate ids are those in the Google Sheet's Kandidatët tab.
 * - Say what the source says and at what stage it is: an investigation is not a conviction.
 * - Keep `status: 'draft'` until the team has agreed the text.
 */
import type { CityEditorial } from '../types.ts';

const tirane: CityEditorial = {
  // summary: 'Një fjali që përmbledh gjendjen e qytetit.',

  comparison: [
    // { topic: 'Kopshtet', positions: { kryetari: 'Çfarë ka bërë, me burim.', ne: 'Çfarë propozojmë.' }, sources: [{ label: '', url: '' }] },
  ],

  // Past local elections from KQZ, shown only with a source URL. `candidate` links a result to someone running again.
  elections: [
    // { year: 2023, turnout: 0, results: [{ name: '', party: '', share: 0, votes: 0, candidate: 'kryetari' }], sources: [{ label: 'KQZ', url: '' }] },
  ],

  // Promises from past campaigns or mandates (outcome: 'mbajtur' | 'pjesërisht' | 'pa-mbajtur' | 'në-proces').
  pledges: [
    // { status: 'draft', by: 'kryetari', title: '', made: 'Fushata 2023', outcome: 'pa-mbajtur', summary: '', sources: [{ label: '', url: '' }] },
  ],

  problems: [
    // { status: 'draft', title: '', body: '', units: ['kashar'], pillar: 'transport', sources: [{ label: '', url: '' }] },
  ],
};

export default tirane;
