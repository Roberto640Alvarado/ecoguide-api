import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AIProviderType } from '@prisma/client';
import { AIProvidersService } from '../../ai-providers/services/ai-providers.service';
import { OpenAISpeechStrategy } from '../strategies/openai-speech.strategy';
import { SpeechAudio } from '../types/speech-synthesis.type';

/**
 * Convierte el texto de un turno de la IA en audio con la voz neuronal de
 * OpenAI, generado en el servidor (no depende del navegador del
 * estudiante). Usa la API key del proveedor OpenAI activo en Proveedores de
 * IA, igual que la transcripción (ver AudioTranscriptionService).
 *
 * Reemplaza a EdgeTtsService (servicio no oficial de Microsoft Edge), que
 * desde octubre de 2026 responde 403 a toda conexión.
 */
@Injectable()
export class SpeechSynthesisService {
  private readonly logger = new Logger(SpeechSynthesisService.name);

  constructor(
    private readonly aiProvidersService: AIProvidersService,
    private readonly openAISpeechStrategy: OpenAISpeechStrategy,
  ) {}

  async synthesize(text: string): Promise<SpeechAudio> {
    const resolved = await this.aiProvidersService.findActiveApiKeyByTypes([
      AIProviderType.OPENAI,
    ]);

    if (!resolved) {
      throw new NotFoundException(
        'La voz de la práctica de speaking necesita un proveedor OpenAI activo. Actívalo en Proveedores de IA.',
      );
    }

    try {
      return await this.openAISpeechStrategy.synthesize(text, resolved.apiKey);
    } catch (error) {
      this.logger.error(
        `OpenAI no pudo generar la voz: ${(error as Error).message}`,
      );
      throw new InternalServerErrorException(
        'No se pudo generar el audio de la IA.',
      );
    }
  }
}
