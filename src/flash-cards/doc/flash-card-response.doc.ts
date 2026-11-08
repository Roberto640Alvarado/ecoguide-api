import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { FlashCardType } from '@prisma/client';

/** Palabra de una flashcard VOCABULARY con su pronunciación. */
@Exclude()
export class VocabularyItemDoc {
  @Expose()
  @ApiProperty()
  wordEn: string;

  @Expose()
  @ApiProperty()
  wordEs: string;

  @Expose()
  @ApiProperty({
    nullable: true,
    description: 'MP3 en inglés, null si no se generó.',
  })
  audioEnUrl: string | null;

  @Expose()
  @ApiProperty({
    nullable: true,
    description: 'MP3 en español, null si no se generó.',
  })
  audioEsUrl: string | null;
}

/**
 * Representación pública de una flashcard.
 * Usar con plainToInstance antes de responder.
 */
@Exclude()
export class FlashCardResponseDoc {
  @Expose()
  @ApiProperty()
  id: string;

  @Expose()
  @ApiProperty()
  protectedAreaId: string;

  @Expose()
  @ApiProperty({ enum: FlashCardType })
  type: FlashCardType;

  @Expose()
  @ApiProperty()
  title: string;

  @Expose()
  @ApiProperty()
  content: string;

  @Expose()
  @ApiProperty({ required: false, nullable: true })
  image: string | null;

  @Expose()
  @ApiProperty()
  order: number;

  @Expose()
  @ApiProperty({ required: false, nullable: true })
  question: string | null;

  @Expose()
  @ApiProperty({ type: [String] })
  options: string[];

  @Expose()
  @ApiProperty({ required: false, nullable: true })
  correctAnswer: string | null;

  @Expose()
  @Type(() => VocabularyItemDoc)
  // Documentos anteriores a este campo no lo traen en MongoDB.
  @Transform(
    ({ value }: { value: VocabularyItemDoc[] | undefined }) => value ?? [],
  )
  @ApiProperty({ type: [VocabularyItemDoc] })
  vocabularyItems: VocabularyItemDoc[];

  @Expose()
  @ApiProperty()
  createdAt: Date;
}
