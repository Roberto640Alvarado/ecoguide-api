import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuestionType } from '@prisma/client';
import { Exclude, Expose } from 'class-transformer';

/**
 * Incluye `correctAnswer` — solo se sirve a través de endpoints restringidos
 * a TEACHER (ver TestsController). El runtime del estudiante para presentar
 * el examen debe usar una representación separada que la omita.
 */
@Exclude()
export class QuestionResponseDoc {
  @Expose()
  @ApiProperty()
  id: string;

  @Expose()
  @ApiProperty({ enum: QuestionType })
  type: QuestionType;

  @Expose()
  @ApiProperty()
  question: string;

  @Expose()
  @ApiPropertyOptional({ nullable: true })
  imageUrl: string | null;

  @Expose()
  @ApiProperty({
    type: [String],
    description:
      'Vacío en WORD_ORDER; ["true", "false"] en TRUE_FALSE; fichas en FILL_IN_BLANK.',
  })
  options: string[];

  @Expose()
  @ApiProperty({
    description:
      'MULTIPLE_CHOICE/FILL_IN_BLANK: la opción correcta. WORD_ORDER: la oración correcta. TRUE_FALSE: "true" o "false".',
  })
  correctAnswer: string;

  @Expose()
  @ApiProperty()
  score: number;
}
