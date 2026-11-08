import { Module } from '@nestjs/common';
import { AIProvidersModule } from '../ai-providers/ai-providers.module';
import { FlashCardAudioService } from './services/flash-card-audio.service';
import { PronunciationAudioStorageService } from './services/pronunciation-audio-storage.service';
import { OpenAIPronunciationStrategy } from './strategies/openai-pronunciation.strategy';
import { FlashCardPronunciationsController } from './controllers/flash-card-pronunciations.controller';

/**
 * Pronunciación (TTS) de las flashcards de vocabulario: endpoint para que el
 * docente genere/regenere un audio, y servicio que FlashCardsModule usa al
 * guardar para generar los que falten.
 */
@Module({
  imports: [AIProvidersModule],
  controllers: [FlashCardPronunciationsController],
  providers: [
    FlashCardAudioService,
    PronunciationAudioStorageService,
    OpenAIPronunciationStrategy,
  ],
  exports: [FlashCardAudioService],
})
export class FlashCardAudioModule {}
