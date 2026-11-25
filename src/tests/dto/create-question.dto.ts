import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuestionType } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  ValidateIf,
} from 'class-validator';

/** Tipos en los que el docente escribe las opciones. */
const QUESTION_TYPES_WITH_OPTIONS: QuestionType[] = [
  QuestionType.MULTIPLE_CHOICE,
  QuestionType.FILL_IN_BLANK,
];

export class CreateQuestionDto {
  @ApiPropertyOptional({
    enum: QuestionType,
    default: QuestionType.MULTIPLE_CHOICE,
    description:
      'Tipo de pregunta. Si se omite se asume MULTIPLE_CHOICE (compatibilidad con clientes anteriores).',
  })
  @IsOptional()
  @IsEnum(QuestionType, { message: 'El tipo de pregunta no es válido.' })
  type?: QuestionType;

  @ApiProperty({
    description:
      'Enunciado. WORD_ORDER: la situación. FILL_IN_BLANK: la oración con un único espacio "___". TRUE_FALSE: la afirmación a evaluar.',
  })
  @IsString()
  @IsNotEmpty({ message: 'La pregunta es requerida.' })
  question: string;

  @ApiPropertyOptional({
    description: 'URL de una imagen opcional que acompaña la pregunta.',
  })
  @IsOptional()
  @IsUrl({}, { message: 'La imagen debe ser una URL válida.' })
  imageUrl?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Opciones de respuesta (mínimo 2). Requerido en MULTIPLE_CHOICE y FILL_IN_BLANK (fichas para completar el espacio); se ignora en WORD_ORDER y TRUE_FALSE.',
  })
  @ValidateIf((dto: CreateQuestionDto) =>
    QUESTION_TYPES_WITH_OPTIONS.includes(
      dto.type ?? QuestionType.MULTIPLE_CHOICE,
    ),
  )
  @IsArray({ message: 'Las opciones deben ser una lista.' })
  @ArrayMinSize(2, { message: 'Cada pregunta necesita al menos 2 opciones.' })
  @IsString({ each: true })
  @IsNotEmpty({ each: true, message: 'Las opciones no pueden estar vacías.' })
  options?: string[];

  @ApiProperty({
    description:
      'MULTIPLE_CHOICE y FILL_IN_BLANK: debe coincidir exactamente con una de las opciones. WORD_ORDER: la oración correcta completa. TRUE_FALSE: "true" o "false".',
  })
  @IsString()
  @IsNotEmpty({ message: 'La respuesta correcta es requerida.' })
  correctAnswer: string;

  @ApiProperty({
    description: 'Puntos que otorga esta pregunta si se acierta.',
  })
  @IsInt()
  @Min(1, { message: 'El puntaje de la pregunta debe ser mayor a 0.' })
  score: number;
}
