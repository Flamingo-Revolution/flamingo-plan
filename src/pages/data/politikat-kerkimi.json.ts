/** /data/politikat-kerkimi.json: the text the search of /politikat/ looks in, by policy; fetched when somebody searches (PolicyList.astro). */
import { searchTexts } from '../../data/politikat/lista.ts';
export const GET = () => new Response(JSON.stringify(searchTexts()), { headers: { 'Content-Type': 'application/json' } });
