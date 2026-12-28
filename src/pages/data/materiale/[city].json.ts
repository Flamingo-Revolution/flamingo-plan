/** /data/materiale/<slug>.json: the policies of the materials editor for a bashki, each with the problem it answers there. */
import { newMapCities } from '../../../data/bashkite/cities.ts';
import { policyChoices } from '../../../materials/politikat.ts';

export const getStaticPaths = () => newMapCities.map((c) => ({ params: { city: c.slug } }));
export const GET = ({ params }: { params: { city: string } }) => Response.json(policyChoices(params.city));
