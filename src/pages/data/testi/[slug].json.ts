/** /data/testi/<slug>.json: the answer for each of our policies in one bashki of the new map, for /politikat/test/. */
import { newMapCities } from '../../../data/bashkite/cities.ts';
import { testsOf } from '../../../data/politikat/testi.ts';

export const getStaticPaths = () => newMapCities.map((c) => ({ params: { slug: c.slug } }));
export const GET = ({ params }: { params: { slug: string } }) =>
  new Response(JSON.stringify(testsOf(params.slug)), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
