import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AIProviderType } from '@prisma/client';
import { AIProvidersService } from '../../ai-providers/services/ai-providers.service';
import { OpenAIPronunciationStrategy } from '../strategies/openai-pronunciation.strategy';
import { PronunciationAudioStorageService } from './pronunciation-audio-storage.service';
import { PronunciationLanguage } from '../enums/pronunciation-language.enum';
import { VocabularyItemAudio } from '../types/pronunciation-audio.type';

/**
 * Cuántas palabras se generan a la vez al guardar (cada una con sus dos
 * idiomas en paralelo), para no disparar decenas de peticiones simultáneas
 * a OpenAI y toparse con su rate limit.
 */
const ITEMS_PER_BATCH = 3;

const MISSING_PROVIDER_MESSAGE =
  'La pronunciación necesita un proveedor OpenAI activo. Actívalo en Proveedores de IA.';

/**
 * Genera la pronunciación de las palabras de vocabulario con la voz neuronal
 * de OpenAI y la sube a Cloudinary. Se usa solo del lado del docente (botón
 * "Generar" o al guardar la flashcard): el estudiante reproduce el MP3
 * guardado y nunca dispara una llamada a la IA.
 *
 * Módulo independiente de speaking-results a propósito: la voz de la
 * llamada de speaking se mantiene intacta.
 */
@Injectable()
export class FlashCardAudioService {
  private readonly logger = new Logger(FlashCardAudioService.name);

  constructor(
    private readonly aiProvidersService: AIProvidersService,
    private readonly openAIPronunciationStrategy: OpenAIPronunciationStrategy,
    private readonly pronunciationAudioStorageService: PronunciationAudioStorageService,
  ) {}

  /** Botón "Generar/Regenerar" del docente: si algo falla, lanza el error. */
  async synthesizeAndUpload(
    text: string,
    language: PronunciationLanguage,
  ): Promise<string> {
    const apiKey = await this.resolveApiKey();

    if (!apiKey) {
      throw new NotFoundException(MISSING_PROVIDER_MESSAGE);
    }

    try {
      return await this.generateOne(text, language, apiKey);
    } catch (error) {
      this.logger.error(
        `No se pudo generar la pronunciación (${language}) de "${text}": ${(error as Error).message}`,
      );
      throw new InternalServerErrorException(
        'No se pudo generar el audio de la pronunciación.',
      );
    }
  }

  /**
   * Al guardar la flashcard: genera solo los audios que faltan. Es "best
   * effort": si no hay proveedor o falla un audio, queda en `null` y la
   * flashcard se guarda igual (volver a guardar lo reintenta).
   */
  async fillMissingAudios(
    items: VocabularyItemAudio[],
  ): Promise<VocabularyItemAudio[]> {
    const hasMissing = items.some(
      (item) => !item.audioEnUrl || !item.audioEsUrl,
    );

    if (!hasMissing) return items;

    const apiKey = await this.resolveApiKey();

    if (!apiKey) {
      this.logger.warn(
        'No hay un proveedor OpenAI activo: la flashcard se guarda sin algunos audios de pronunciación.',
      );
      return items;
    }

    const result: VocabularyItemAudio[] = [];

    for (let start = 0; start < items.length; start += ITEMS_PER_BATCH) {
      const batch = items.slice(start, start + ITEMS_PER_BATCH);
      result.push(
        ...(await Promise.all(
          batch.map((item) => this.fillItem(item, apiKey)),
        )),
      );
    }

    return result;
  }

  private async fillItem(
    item: VocabularyItemAudio,
    apiKey: string,
  ): Promise<VocabularyItemAudio> {
    const [audioEnUrl, audioEsUrl] = await Promise.all([
      item.audioEnUrl ??
        this.tryGenerate(item.wordEn, PronunciationLanguage.EN, apiKey),
      item.audioEsUrl ??
        this.tryGenerate(item.wordEs, PronunciationLanguage.ES, apiKey),
    ]);

    return { ...item, audioEnUrl, audioEsUrl };
  }

  private async tryGenerate(
    text: string,
    language: PronunciationLanguage,
    apiKey: string,
  ): Promise<string | null> {
    try {
      return await this.generateOne(text, language, apiKey);
    } catch (error) {
      this.logger.error(
        `No se pudo generar la pronunciación (${language}) de "${text}": ${(error as Error).message}`,
      );
      return null;
    }
  }

  private async generateOne(
    text: string,
    language: PronunciationLanguage,
    apiKey: string,
  ): Promise<string> {
    const audio = await this.openAIPronunciationStrategy.synthesize(
      text,
      language,
      apiKey,
    );

    return this.pronunciationAudioStorageService.upload(audio.buffer);
  }

  private async resolveApiKey(): Promise<string | null> {
    const resolved = await this.aiProvidersService.findActiveApiKeyByTypes([
      AIProviderType.OPENAI,
    ]);

    return resolved?.apiKey ?? null;
  }
}
