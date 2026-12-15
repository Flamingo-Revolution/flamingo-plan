/** The parties a bashki can be governed by, as the maps colour them: the two large ones, then everyone else. */
export const parties = [
  { id: 'ps', label: 'Partia Socialiste', color: '#e0566b', match: (p: string) => p.startsWith('Partia Socialiste') },
  { id: 'pd', label: 'Partia Demokratike', color: '#3f7ac4', match: (p: string) => p.startsWith('Partia Demokratike') },
  { id: 'tjeter', label: 'Parti të tjera', color: '#3a9d6e', match: () => true },
];
export const partyOf = (p?: string) => (p ? parties.find((x) => x.match(p)) : undefined);
