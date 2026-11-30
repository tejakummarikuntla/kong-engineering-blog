/** Lower case without accents, for matching typed text: "Małek" and "malek" both fold to "malek". */
export const fold = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/ł/g, 'l').replace(/ø/g, 'o');
