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
} as const satisfies Record<string, Photograph>;

/** Credits a photograph for what is taken from it. */
export const from = (photograph: keyof typeof PHOTOGRAPHS, took: string): Reference => ({ ...PHOTOGRAPHS[photograph], took });
