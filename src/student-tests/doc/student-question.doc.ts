import { QuestionType } from '@prisma/client';
import { Exclude, Expose } from 'class-transformer';

/**
 * Representación de una pregunta para que el estudiante la RESPONDA (no para
 * revisar resultados, ver AnswerResponseDoc). Nunca incluye `correctAnswer`
 * — es la razón de ser de este doc, separado del QuestionResponseDoc que
 * usa el docente en /tests.
 *
 * - MULTIPLE_CHOICE: `options` trae las opciones y `words` va vacío.
 * - FILL_IN_BLANK: `question` trae la oración con "___" y `options` las
 *   fichas para completarla.
 * - TRUE_FALSE: `options` es ["true", "false"].
 * - WORD_ORDER: `words` trae las palabras de la oración correcta ya
 *   desordenadas (se barajan en cada petición) y `options` va vacío.
 */
@Exclude()
export class StudentQuestionDoc {
  @Expose()
  id: string;

  @Expose()
  type: QuestionType;

  @Expose()
  question: string;

  @Expose()
  imageUrl: string | null;

  @Expose()
  options: string[];

  @Expose()
  words: string[];

  @Expose()
  score: number;
}
