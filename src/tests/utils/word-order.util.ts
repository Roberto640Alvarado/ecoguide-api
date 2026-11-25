import { randomInt } from 'crypto';

/** Mínimo/máximo de palabras que puede tener una pregunta WORD_ORDER. */
export const WORD_ORDER_MIN_WORDS = 2;
export const WORD_ORDER_MAX_WORDS = 25;

/** Recorta y colapsa espacios internos: "  I  can help " → "I can help". */
export function normalizeSentence(sentence: string): string {
  return sentence.trim().replace(/\s+/g, ' ');
}

/**
 * Divide la oración en palabras por espacios. La puntuación queda pegada a
 * su palabra ("trail." es una sola ficha), así el estudiante no tiene que
 * ubicar signos sueltos.
 */
export function splitSentenceIntoWords(sentence: string): string[] {
  const normalized = normalizeSentence(sentence);

  return normalized.length > 0 ? normalized.split(' ') : [];
}

/**
 * Fisher–Yates con `crypto.randomInt`. Si el resultado coincide con el orden
 * correcto (pasa seguido con oraciones cortas) se vuelve a barajar, para que
 * el estudiante nunca reciba la respuesta ya armada. Si todas las palabras
 * son iguales no hay orden distinto posible y se devuelve tal cual.
 */
export function shuffleWords(words: string[]): string[] {
  const hasDistinctOrder = new Set(words).size > 1;
  const maxTries = 10;
  let shuffled = [...words];

  for (let attempt = 0; attempt < maxTries; attempt++) {
    shuffled = [...words];

    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    if (!hasDistinctOrder || shuffled.join(' ') !== words.join(' ')) {
      return shuffled;
    }
  }

  // Caso extremo: forzar un orden distinto rotando una posición.
  return [...words.slice(1), words[0]];
}
