import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FlashCardType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { VocabularyItemDto } from './vocabulary-item.dto';

/** Máximo de palabras por flashcard VOCABULARY. */
export const VOCABULARY_ITEMS_MAX = 30;

export class CreateFlashCardDto {
  @ApiProperty({ description: 'Id del área protegida a la que pertenece.' })
  @IsMongoId({ message: 'El protectedAreaId no es un id válido.' })
  protectedAreaId: string;

  @ApiProperty({ enum: FlashCardType })
  @IsEnum(FlashCardType, { message: 'El tipo de flashcard no es válido.' })
  type: FlashCardType;

  @ApiProperty({ example: 'La importancia del bosque nuboso' })
  @IsString()
  @IsNotEmpty({ message: 'El título es requerido.' })
  title: string;

  @ApiProperty({
    example: 'El bosque nuboso alberga especies endémicas...',
    description:
      'Requerido salvo en VOCABULARY, donde es una descripción opcional ' +
      '(las palabras van en vocabularyItems).',
  })
  @ValidateIf(
    (dto: CreateFlashCardDto) => dto.type !== FlashCardType.VOCABULARY,
  )
  @IsString()
  @IsNotEmpty({ message: 'El contenido es requerido.' })
  content?: string;

  @ApiPropertyOptional({ description: 'URL de la imagen de apoyo.' })
  @IsOptional()
  @IsUrl({}, { message: 'La imagen debe ser una URL válida.' })
  image?: string;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description:
      'Posición de la flashcard. Si se omite, el servicio la asigna ' +
      'automáticamente según la secuencia fija de categorías (WELCOME, ' +
      'GASTRONOMY, FLORA_FAUNA, ENVIRONMENTAL, CURIOUS_FACT, VOCABULARY) y ' +
      'la cantidad de flashcards existentes de ese mismo tipo en el área.',
  })
  @IsOptional()
  @IsInt()
  @Min(1, { message: 'El orden debe ser mayor o igual a 1.' })
  order?: number;

  @ApiPropertyOptional({
    description: 'Requerido solo cuando type = ENVIRONMENTAL.',
  })
  @ValidateIf(
    (dto: CreateFlashCardDto) => dto.type === FlashCardType.ENVIRONMENTAL,
  )
  @IsString()
  @IsNotEmpty({
    message: 'La pregunta es requerida para flashcards de tipo ENVIRONMENTAL.',
  })
  question?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Requerido solo cuando type = ENVIRONMENTAL (mínimo 2 opciones).',
  })
  @ValidateIf(
    (dto: CreateFlashCardDto) => dto.type === FlashCardType.ENVIRONMENTAL,
  )
  @IsArray()
  @ArrayMinSize(2, {
    message:
      'Debe haber al menos 2 opciones para flashcards de tipo ENVIRONMENTAL.',
  })
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional({
    description: 'Requerido solo cuando type = ENVIRONMENTAL.',
  })
  @ValidateIf(
    (dto: CreateFlashCardDto) => dto.type === FlashCardType.ENVIRONMENTAL,
  )
  @IsString()
  @IsNotEmpty({
    message:
      'La respuesta correcta es requerida para flashcards de tipo ENVIRONMENTAL.',
  })
  correctAnswer?: string;

  @ApiPropertyOptional({
    type: [VocabularyItemDto],
    description: `Requerido solo cuando type = VOCABULARY (1 a ${VOCABULARY_ITEMS_MAX} palabras).`,
  })
  @ValidateIf(
    (dto: CreateFlashCardDto) => dto.type === FlashCardType.VOCABULARY,
  )
  @IsArray()
  @ArrayMinSize(1, { message: 'Agrega al menos una palabra de vocabulario.' })
  @ArrayMaxSize(VOCABULARY_ITEMS_MAX, {
    message: `Una flashcard puede tener como máximo ${VOCABULARY_ITEMS_MAX} palabras.`,
  })
  @ValidateNested({ each: true })
  @Type(() => VocabularyItemDto)
  vocabularyItems?: VocabularyItemDto[];
}
