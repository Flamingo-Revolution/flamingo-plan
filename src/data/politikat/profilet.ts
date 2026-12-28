/** Voter groups and what they need, not used by any page now (the retired city workbook read them). A DRAFT by Plani27: the groups and their links are a judgement, the figures are not. */
export const groups: { id: string; name: string; count?: [string, string?]; needs: string; services: string }[] = [
  { id: 'familje-me-femije', name: 'Familje me fëmijë të vegjël', count: ['population.age_0_14_share', 'population.total'], needs: 'services.kopshte.access;smp:regjistrimi_kopshte_publike;smp:femije_per_mesues_kopshte_publike', services: 'cerdhet;kopshtet;sporti' },
  { id: 'nxenes', name: 'Nxënës dhe prindërit e tyre', count: ['services.pupils_9_year'], needs: 'services.class_size;services.shkolla.access', services: 'godinat-e-shkollave;ndihma-per-nxenesit;konviktet' },
  { id: 'te-rinj', name: 'Të rinj dhe studentë', needs: 'services.kulture.access;services.loje.access', services: 'rinia;sporti;kultura-vendore;banesat-me-kosto-te-ulet' },
  { id: 'te-moshuar', name: 'Të moshuar 65+', count: ['population.age_65_plus_share', 'population.total'], needs: 'services.shendeti.access;smp:pak_me_mbeshtetje_sociale', services: 'sherbimet-sociale;godinat-shendetesore' },
  { id: 'aftesi-te-kufizuar', name: 'Persona me aftësi të kufizuara', count: ['social.difficulty_share', 'population.total'], needs: 'smp:pak_me_mbeshtetje_sociale', services: 'aksesueshmeria;sherbimet-sociale' },
  { id: 'familje-ne-nevoje', name: 'Familje me ndihmë ekonomike', count: ['social.economic_aid_share', 'population.households'], needs: 'smp:strehimi_social_miratimi;smp:qendra_sociale_per_10000_banore', services: 'ndihma-ekonomike;banesat-sociale;fondi-social' },
  { id: 'qiramarres', name: 'Qiramarrës', needs: 'smp:strehimi_social_miratimi', services: 'subvencioni-i-qirase;banesat-sociale;banesat-me-kosto-te-ulet' },
  { id: 'te-kthyer', name: 'Të kthyer nga emigracioni', count: ['population.returned_share', 'population.total'], needs: '', services: 'diaspora;biznesi-i-vogel' },
  { id: 'biznese', name: 'Biznese të vogla', needs: 'smp:ekzekutimi_i_buxhetit', services: 'biznesi-i-vogel;tregjet;taksat-vendore;tarifat-vendore;prokurimi' },
  { id: 'fermere', name: 'Fermerë', needs: 'smp:kanale_ujitje_funksionale', services: 'ujitja;grantet-bujqesi;keshillimi-bujqesor;toka-bujqesore' },
  { id: 'banore-fshatra', name: 'Banorë të fshatrave', needs: 'smp:mbetje_mbulimi_rural;services.transport.access', services: 'uji-ne-fshatra;mbledhja-e-mbetjeve;transporti-publik;rruget-vendore' },
  { id: 'perdorues-transporti', name: 'Kush udhëton pa makinë', needs: 'services.transport.access', services: 'transporti-publik;bicikletat-kembesoret;aksesueshmeria' },
];
