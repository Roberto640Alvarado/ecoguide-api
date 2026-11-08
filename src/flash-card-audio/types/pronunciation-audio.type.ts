/** Audio MP3 generado para la pronunciación de una palabra. */
export interface PronunciationAudio {
  buffer: Buffer;
  mimeType: 'audio/mpeg';
}

/**
 * Palabra de vocabulario con su pronunciación en cada idioma. Un audio en
 * `null` significa que todavía no se generó (o que falló la última vez).
 */
export interface VocabularyItemAudio {
  wordEn: string;
  wordEs: string;
  audioEnUrl: string | null;
  audioEsUrl: string | null;
}
