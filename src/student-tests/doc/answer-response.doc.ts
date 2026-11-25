import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

/**
 * En preguntas de opción múltiple nunca incluye la respuesta correcta — solo
 * si la del estudiante fue acertada o no (`isCorrect`). En WORD_ORDER sí
 * expone `correctSentence` (snapshot guardado al calificar) para que el
 * estudiante compare la oración que armó con la correcta en los resultados.
 */
@Exclude()
export class AnswerResponseDoc {
  @Expose()
  @ApiProperty()
  questionId: string;

  @Expose()
  @ApiProperty()
  studentAnswer: string;

  @Expose()
  @ApiProperty()
  isCorrect: boolean;

  @Expose()
  @ApiPropertyOptional({
    nullable: true,
    description:
      'Solo WORD_ORDER: la oración correcta, para compararla con la del estudiante.',
  })
  correctSentence: string | null;
}
