/**
 * Marca del espacio en blanco en preguntas FILL_IN_BLANK: tres o más guiones
 * bajos seguidos (ej. "Please don't ___ the animals.").
 */
export const FILL_IN_BLANK_MARKER = /_{3,}/g;

/** Cuántos espacios "___" tiene un enunciado. */
export function countBlanks(text: string): number {
  return text.match(FILL_IN_BLANK_MARKER)?.length ?? 0;
}

/** Respuestas válidas de una pregunta TRUE_FALSE (también sus `options`). */
export const TRUE_FALSE_ANSWERS = ['true', 'false'] as const;

export function isTrueFalseAnswer(value: string): boolean {
  return (TRUE_FALSE_ANSWERS as readonly string[]).includes(
    value.trim().toLowerCase(),
  );
}
