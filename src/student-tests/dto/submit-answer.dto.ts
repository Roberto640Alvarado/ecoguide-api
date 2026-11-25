import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class SubmitAnswerDto {
  @ApiProperty({ description: 'Id de la pregunta respondida (Question.id).' })
  @IsString()
  @IsNotEmpty({ message: 'El questionId es requerido.' })
  questionId: string;

  @ApiProperty({
    description:
      'MULTIPLE_CHOICE/FILL_IN_BLANK: la opción elegida. WORD_ORDER: la oración armada, con las palabras en el orden elegido separadas por un espacio. TRUE_FALSE: "true" o "false".',
  })
  @IsString()
  @IsNotEmpty({ message: 'La respuesta es requerida.' })
  studentAnswer: string;
}
