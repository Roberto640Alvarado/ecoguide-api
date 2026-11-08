import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PronunciationLanguage } from '../enums/pronunciation-language.enum';

/** Máximo de caracteres de una palabra/frase de vocabulario. */
export const VOCABULARY_WORD_MAX_LENGTH = 100;

export class GeneratePronunciationDto {
  @ApiProperty({ example: 'Volcanic caldera' })
  @IsString()
  @IsNotEmpty({ message: 'El texto a pronunciar es requerido.' })
  @MaxLength(VOCABULARY_WORD_MAX_LENGTH, {
    message: `El texto no puede superar ${VOCABULARY_WORD_MAX_LENGTH} caracteres.`,
  })
  text: string;

  @ApiProperty({ enum: PronunciationLanguage })
  @IsEnum(PronunciationLanguage, { message: 'El idioma no es válido.' })
  language: PronunciationLanguage;
}
