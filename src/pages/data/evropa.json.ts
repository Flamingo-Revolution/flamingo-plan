/** /data/evropa.json: every European proposal, for /politikat/harta/ and /politikat/partite/ (src/data/politikat/evropa.ts). */
import { europeJson } from '../../data/politikat/evropa.ts';
export const GET = () => new Response(europeJson, { headers: { 'Content-Type': 'application/json' } });
