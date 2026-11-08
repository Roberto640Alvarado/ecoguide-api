import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { VOCABULARY_WORD_MAX_LENGTH } from '../../flash-card-audio/dto/generate-pronunciation.dto';

/**
 * Palabra de una flashcard VOCABULARY. Los audios llegan con la URL que
 * devolvió POST /flash-cards/pronunciations (si el docente los generó desde
 * el formulario) o vacíos: al guardar se generan los que falten.
 */
export class VocabularyItemDto {
  @ApiProperty({ example: 'Volcanic caldera' })
  @IsString()
  @IsNotEmpty({ message: 'La palabra en inglés es requerida.' })
  @MaxLength(VOCABULARY_WORD_MAX_LENGTH, {
    message: `La palabra en inglés no puede superar ${VOCABULARY_WORD_MAX_LENGTH} caracteres.`,
  })
  wordEn: string;

  @ApiProperty({ example: 'Caldera volcánica' })
  @IsString()
  @IsNotEmpty({ message: 'La palabra en español es requerida.' })
  @MaxLength(VOCABULARY_WORD_MAX_LENGTH, {
    message: `La palabra en español no puede superar ${VOCABULARY_WORD_MAX_LENGTH} caracteres.`,
  })
  wordEs: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUrl({}, { message: 'El audio en inglés debe ser una URL válida.' })
  audioEnUrl?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUrl({}, { message: 'El audio en español debe ser una URL válida.' })
  audioEsUrl?: string | null;
}
