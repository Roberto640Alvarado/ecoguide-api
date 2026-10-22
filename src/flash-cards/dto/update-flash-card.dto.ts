import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsOptional, IsUrl } from 'class-validator';
import { CreateFlashCardDto } from './create-flash-card.dto';

/**
 * protectedAreaId se excluye intencionalmente: una flashcard no debe poder
 * "moverse" de área protegida vía update, solo editarse dentro de la misma.
 *
 * image se redefine para aceptar `null`: es la forma explícita de quitar la
 * imagen de una flashcard (omitir el campo significa "no modificarlo").
 */
export class UpdateFlashCardDto extends PartialType(
  OmitType(CreateFlashCardDto, ['protectedAreaId', 'image'] as const),
) {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'URL de la imagen de apoyo. Enviar null para quitarla.',
  })
  @IsOptional()
  @IsUrl({}, { message: 'La imagen debe ser una URL válida.' })
  image?: string | null;
}
