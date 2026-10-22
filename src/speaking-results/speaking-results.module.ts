import { Module } from '@nestjs/common';
import { SpeakingResultsService } from './services/speaking-results.service';
import { AudioTranscriptionService } from './services/audio-transcription.service';
import { SpeechSynthesisService } from './services/speech-synthesis.service';
import { OpenAISpeechStrategy } from './strategies/openai-speech.strategy';
import { SpeakingResultsRepository } from './repositories/speaking-results.repository';
import { SpeakingResultsController } from './controllers/speaking-results.controller';
import { ProtectedAreasModule } from '../protected-areas/protected-areas.module';
import { SpeakingPracticesModule } from '../speaking-practices/speaking-practices.module';
import { AIProvidersModule } from '../ai-providers/ai-providers.module';

@Module({
  imports: [ProtectedAreasModule, SpeakingPracticesModule, AIProvidersModule],
  controllers: [SpeakingResultsController],
  providers: [
    SpeakingResultsService,
    AudioTranscriptionService,
    SpeechSynthesisService,
    OpenAISpeechStrategy,
    SpeakingResultsRepository,
  ],
  exports: [SpeakingResultsService],
})
export class SpeakingResultsModule {}
