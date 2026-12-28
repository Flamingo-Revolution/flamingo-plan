/**
 * Every design by material id: the registry (../materials.ts) takes them from here, and so does the text editor in
 * the browser (../client.ts), which redraws a material when its texts change.
 */
import type { Design, TextDesign } from '../kit.ts';
import { posterA3 } from './poster-a3.ts';
import { leafletA5 } from './fletepalosje-a5.ts';
import { noticeA4 } from './njoftim-a4.ts';
import { badgesA4 } from './distinktive.ts';
import { stickersA4 } from './ngjitese.ts';
import { story } from './story.ts';
import { square } from './katror.ts';
import { cover } from './kopertina.ts';
import { meetingA4, meetingStory } from './takim.ts';
import { doorHanger } from './vare-dere.ts';
import { pinnedPost } from './postimi-fiksuar.ts';
import { mapA3, mapPost } from './harta.ts';
import { signupA4 } from './regjistrimi.ts';
import { rollup } from './rollup.ts';
import { policiesPost, programmeA4 } from './programi.ts';
import { questionnaireA4, surveyGuide, tallyA4 } from './anketa.ts';
import { doorScript, pressRelease, whatsapp } from './tekstet.ts';

export const designs: Record<string, Design> = {
  'poster-a3': posterA3,
  'fletepalosje-a5': leafletA5,
  'njoftim-a4': noticeA4,
  'takim-a4': meetingA4,
  'vare-dere': doorHanger,
  distinktive: badgesA4,
  ngjitese: stickersA4,
  story,
  katror: square,
  kopertina: cover,
  'takim-story': meetingStory,
  'harta-a3': mapA3,
  'harta-post': mapPost,
  'regjistrimi-a4': signupA4,
  rollup,
  'programi-a4': programmeA4,
  'politikat-post': policiesPost,
  'pyetesori-a4': questionnaireA4,
  'permbledhja-a4': tallyA4,
};
export const textDesigns: Record<string, TextDesign> = {
  'postimi-fiksuar': pinnedPost,
  'mesazhi-whatsapp': whatsapp,
  'skripti-dere': doorScript,
  'njoftim-shtypi': pressRelease,
  'si-pyetet': surveyGuide,
};
