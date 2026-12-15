/** The share cards as PNG files, /<city>/kartat/<id>.png, 1080 × 1350: see src/cards/cards.ts. */
import type { APIRoute } from 'astro';
import { allCards, type Card } from '../../../cards/cards.ts';
import { renderPng } from '../../../cards/render.ts';

export function getStaticPaths() {
  return allCards().map(({ city, card }) => ({ params: { city, card: card.id }, props: { card } }));
}

export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await renderPng((props as { card: Card }).card.el)), { headers: { 'Content-Type': 'image/png' } });
