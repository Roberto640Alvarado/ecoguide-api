import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { FlashCardAudioService } from '../services/flash-card-audio.service';
import { GeneratePronunciationDto } from '../dto/generate-pronunciation.dto';
import { PronunciationResponseDoc } from '../doc/pronunciation-response.doc';

/**
 * Generación bajo demanda de la pronunciación de una palabra de vocabulario,
 * para que el docente la escuche (y la regenere si no le convence) antes de
 * guardar la flashcard. El estudiante nunca llama a este endpoint: solo
 * reproduce la URL guardada.
 */
@ApiTags('FlashCards')
@ApiBearerAuth()
@Controller('flash-cards/pronunciations')
export class FlashCardPronunciationsController {
  constructor(private readonly flashCardAudioService: FlashCardAudioService) {}

  @Post()
  @Roles(UserRole.TEACHER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Genera con IA el audio de la pronunciación de una palabra y devuelve su URL.',
  })
  @ApiResponse({ status: 201, type: PronunciationResponseDoc })
  @ApiResponse({ status: 404, description: 'No hay proveedor OpenAI activo.' })
  @ApiResponse({ status: 500, description: 'No se pudo generar el audio.' })
  async generate(
    @Body() dto: GeneratePronunciationDto,
  ): Promise<{ message: string; data: PronunciationResponseDoc }> {
    const url = await this.flashCardAudioService.synthesizeAndUpload(
      dto.text.trim(),
      dto.language,
    );

    return { message: 'Pronunciación generada correctamente.', data: { url } };
  }
}
