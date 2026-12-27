// The photographs that ordinary people's clothes follow, for more than one person to credit. Each
// says for itself what it takes from one (../made/figures).

import type { Reference } from "../made/contract";

type Photograph = Omit<Reference, "took">;

const SARAP = { maker: "Carl Sarap", licence: "CC BY 4.0" } as const;
const VAISANEN = { maker: "Armas Otto Väisänen", collection: "National Museum of Finland, on Wikimedia Commons" } as const;

export const PHOTOGRAPHS = {
  twoMenAtFair: { ...SARAP, title: "Petseri laat, kaks meest (TLM Fn 10612:308)", year: "1936", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/4367260" },
  fairWares: { ...SARAP, title: "Petseri laat (RM Fn 1040:1521)", year: "1937", collection: "Virumaa Muuseumid", url: "https://www.muis.ee/museaalview/2196046" },
  womanWithBaskets: { ...SARAP, title: "Petseri laat, setu naine laastukorvidega (TLM Fn 10612:324)", year: "1936", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/4367276" },
  womenAtFair: { ...SARAP, title: "Petseri laat, setu naised (TLM Fn 10612:320)", year: "1936", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/4367272" },
  poundingGrain: { title: "\"Terä surumine\" (ERM Fk 733:19)", maker: "Eerik Laid", year: "1935", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/677985", licence: "CC BY 4.0" },
  farmFamily: { title: "Oleninite perekond Mõlnikovo küla Volkovo talu (ERM Fk 733:14)", maker: "Eerik Laid", year: "1935", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/677980", licence: "CC BY 4.0" },
  fourMen: { ...VAISANEN, title: "SUK127 115", year: "1912 to 1914", url: "https://commons.wikimedia.org/wiki/File:SUK127_115.jpg", licence: "CC BY-SA 4.0" },
  manAtWork: { ...VAISANEN, title: "Hesdosi is manufacturing the kannel SUK127 69", year: "1912", url: "https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg", licence: "CC BY 4.0" },
  manOnStep: { ...VAISANEN, title: "Matte plays the kantele SUK127 145", year: "1912 or 1914", url: "https://commons.wikimedia.org/wiki/File:Matte_plays_the_kantele_SUK127_145.jpg", licence: "CC BY 4.0" },
  oldWoman: { title: "Johannes Pääsuke 6 (Eakas naine)", maker: "Johannes Pääsuke", year: "1913", collection: "Narva Muuseum, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_6.jpg", licence: "public domain" },
  shepherdBoy: { title: "13-year-old shepherd Vasila Vassil plays the alder horn SUK 127 137", maker: "Armas Otto Väisänen", year: "1912", collection: "National Museum of Finland, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:13-year-old_shepherd_Vasila_Vassil_plays_the_alder_horn_SUK_127_137.jpg", licence: "CC BY 4.0" },
  oldPeopleWithChild: { ...VAISANEN, title: "SUK127 149", year: "1912 to 1914", url: "https://commons.wikimedia.org/wiki/File:SUK127_149.jpg", licence: "CC BY-SA 4.0" },
  womenAndGirls: { title: "Setu naised ja tüdrukud Võmmorski külas Setomaa vallas (ERM Fk 213:170)", maker: "Johannes Pääsuke", year: "1913", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/609556", licence: "CC BY 4.0" },
  girlAtFair: { ...SARAP, title: "TLM Fn 10612:319", year: "1936", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/4367271" },
  oldManWalking: { ...SARAP, title: "Petseri laat, setu mees (TLM Fn 10612:310)", year: "1936", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/4367262" },
  oldMenTalking: { ...SARAP, title: "Petseri laat, kaks setu meest vestlemas (TLM Fn 10612:289)", year: "1937", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/4367241" },
  oldMenSitting: { title: "Johannes Pääsuke 214 209", maker: "Johannes Pääsuke", year: "undated", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_214_209.jpg", licence: "public domain" },
  oldManInHat: { title: "Vanamees Anija vallast - kaapkübara, pihtkuue, põlvpükste ja säärekatetega (AM _ 13741:342 F 11684:316)", maker: "Heinrich Tiidermann", year: "about 1896 to about 1902", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/2037073", licence: "none stated" },
  oldWomanDrawn: { title: "Vanaeit Pakrilt (EKM j 7291 G 7240)", maker: "Kristjan Raud", year: "undated", collection: "Eesti Kunstimuuseum", url: "https://www.muis.ee/museaalview/1479709", licence: "none stated" },
  oldWomanOnStep: { title: "Tüüpiline vanaeit Mäe tänav 17 (ERM Fk 349:320)", maker: "Johannes Pääsuke", year: "1914", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/664896", licence: "CC BY 4.0" },
  tsarWithCourt: { title: "Tale of tsar Saltan - Kucherenko's workshop (1910s) 02", maker: "Kucherenko's workshop", year: "1910s", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Tale_of_tsar_Saltan_-_Kucherenko%27s_workshop_%281910s%29_02.jpg", licence: "public domain" },
  twoSoldiers: { title: "Dmitry Bagaev with a fellow soldier in winter uniforms, Novonikolaevsk (now Novosibirsk), 1916", maker: "maker unknown", year: "1916", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Dmitry_Bagaev_with_a_fellow_soldier_in_winter_uniforms,_Novonikolaevsk_(now_Novosibirsk),_1916.jpg", licence: "public domain" },
  lordAndGuard: { title: "Mõisnik ja väljavaht (EKM j 153:967/21 G 558)", maker: "Kristjan Raud", year: "1885", collection: "Eesti Kunstimuuseum", url: "https://www.muis.ee/museaalview/1495772", licence: "none stated" },
  villagePriest: { title: "Preester Karl Ustav, visiitportree (ERM Fk 493:56)", maker: "Aleksandr Kononov", year: "about 1900 to about 1907", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/653876", licence: "CC BY-NC 4.0" },
  priestPortrait: { title: "Õigeusu vaimulik Jakov Boikov, kabinetportree (ERM Fk 493:82)", maker: "Aleksander Grünbladt", year: "about 1890 to about 1900", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/654269", licence: "CC BY-NC 4.0" },
  priestWithBroadBeard: { title: "Nikolai Bezhanitsky", maker: "maker unknown", year: "about 1900", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Nikolai_Bezhanitsky.jpg", licence: "public domain" },
  priestWithGrizzledBeard: { title: "LiubimovNeofitPorfirievich", maker: "maker unknown", year: "1900s", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:LiubimovNeofitPorfirievich.jpg", licence: "public domain" },
  peasantInProfile: { title: "Head study of a Peasant from Tambov Governorate", maker: "Ilya Repin", year: "1878", collection: "The Metropolitan Museum of Art, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Head_study_of_a_Peasant_from_Tambov_Governorate_MET_DP864073.jpg", licence: "CC0" },
  singersInProfile: { title: "Inha runonlaulajat", maker: "I. K. Inha", year: "1894", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Inha_runonlaulajat.jpg", licence: "public domain" },
  singerInProfile: { title: "Miihkali Perttunen, Ladvozero, 1894 (1)", maker: "I. K. Inha", year: "1894", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Miihkali_Perttunen,_Ladvozero,_1894_(1).jpg", licence: "public domain" },
  singerWithLongBeard: { title: "Runonlaulaja Petri Shemeikka, Ristivaara 1907 (KK3490-590)", maker: "Samuli Paulaharju", year: "1907", collection: "Finnish Heritage Agency, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Runonlaulaja_Petri_Shemeikka,_Ristivaara_1907_(KK3490-590).tif", licence: "CC BY 4.0" },
  oldKantelePlayer: { ...VAISANEN, title: "76-vuotias kanteleensoittaja Fedja Happo 1917 (KK3015-45)", year: "1917", collection: "Finnish Heritage Agency, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:76-vuotias_kanteleensoittaja_Fedja_Happo_1917_(KK3015-45).tif", licence: "CC BY 4.0" },
  threeYoungMen: { ...VAISANEN, title: "SUK127 135", year: "1912 to 1914", url: "https://commons.wikimedia.org/wiki/File:SUK127_135.jpg", licence: "CC BY 4.0" },
} as const satisfies Record<string, Photograph>;

/** Credits a photograph for what is taken from it. */
export const from = (photograph: keyof typeof PHOTOGRAPHS, took: string): Reference => ({ ...PHOTOGRAPHS[photograph], took });

/** The old pollard willows that the devil's wooden body follows. */
export const WILLOWS: readonly Reference[] = [
  { title: "Alte Kopfweide am Nordrand der Oderhänge Mallnow", maker: "F. Peter Müller", year: "1996", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_am_Nordrand_der_Oderh%C3%A4nge_Mallnow.jpg", licence: "CC BY 4.0", took: "The bark in long ridges that twist round the trunk, and the trunk widening to a head of healed cuts" },
  { title: "Alte Kopfweide im Maisbachtal", maker: "Michael Linnenbach", year: "2015", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_im_Maisbachtal.jpg", licence: "CC BY-SA 4.0", took: "The trunk split open from below, so that it stands as if on legs" },
  { title: "Pollard Willow", maker: "Vincent van Gogh", year: "1882", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Pollard_Willow.jpg", licence: "public domain", took: "The stubs of cut branches round the top, and a few withered shoots" },
];
