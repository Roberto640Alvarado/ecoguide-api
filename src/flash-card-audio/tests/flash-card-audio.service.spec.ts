import { Test, TestingModule } from '@nestjs/testing';
import {
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AIProviderType } from '@prisma/client';
import { FlashCardAudioService } from '../services/flash-card-audio.service';
import { PronunciationAudioStorageService } from '../services/pronunciation-audio-storage.service';
import { OpenAIPronunciationStrategy } from '../strategies/openai-pronunciation.strategy';
import { AIProvidersService } from '../../ai-providers/services/ai-providers.service';
import { PronunciationLanguage } from '../enums/pronunciation-language.enum';
import { aiProvidersServiceMock } from './mocks/ai-providers-service.mock';
import { openAIPronunciationStrategyMock } from './mocks/openai-pronunciation-strategy.mock';
import { pronunciationAudioStorageServiceMock } from './mocks/pronunciation-audio-storage-service.mock';

describe('FlashCardAudioService', () => {
  let service: FlashCardAudioService;

  const audio = { buffer: Buffer.from('mp3'), mimeType: 'audio/mpeg' };
  const provider = { providerType: AIProviderType.OPENAI, apiKey: 'key' };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FlashCardAudioService,
        { provide: AIProvidersService, useValue: aiProvidersServiceMock },
        {
          provide: OpenAIPronunciationStrategy,
          useValue: openAIPronunciationStrategyMock,
        },
        {
          provide: PronunciationAudioStorageService,
          useValue: pronunciationAudioStorageServiceMock,
        },
      ],
    }).compile();

    service = module.get(FlashCardAudioService);
  });

  describe('synthesizeAndUpload', () => {
    it('genera, sube y devuelve la URL', async () => {
      aiProvidersServiceMock.findActiveApiKeyByTypes.mockResolvedValue(
        provider,
      );
      openAIPronunciationStrategyMock.synthesize.mockResolvedValue(audio);
      pronunciationAudioStorageServiceMock.upload.mockResolvedValue(
        'https://cdn/river.mp3',
      );

      const url = await service.synthesizeAndUpload(
        'River',
        PronunciationLanguage.EN,
      );

      expect(openAIPronunciationStrategyMock.synthesize).toHaveBeenCalledWith(
        'River',
        PronunciationLanguage.EN,
        'key',
      );
      expect(url).toBe('https://cdn/river.mp3');
    });

    it('lanza NotFoundException si no hay proveedor OpenAI activo', async () => {
      aiProvidersServiceMock.findActiveApiKeyByTypes.mockResolvedValue(null);

      await expect(
        service.synthesizeAndUpload('River', PronunciationLanguage.EN),
      ).rejects.toThrow(NotFoundException);
    });

    it('lanza InternalServerErrorException si OpenAI falla', async () => {
      aiProvidersServiceMock.findActiveApiKeyByTypes.mockResolvedValue(
        provider,
      );
      openAIPronunciationStrategyMock.synthesize.mockRejectedValue(
        new Error('429'),
      );

      await expect(
        service.synthesizeAndUpload('River', PronunciationLanguage.EN),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('fillMissingAudios', () => {
    it('no consulta proveedores si todos los audios existen', async () => {
      const items = [
        {
          wordEn: 'River',
          wordEs: 'Río',
          audioEnUrl: 'https://cdn/en.mp3',
          audioEsUrl: 'https://cdn/es.mp3',
        },
      ];

      const result = await service.fillMissingAudios(items);

      expect(result).toEqual(items);
      expect(
        aiProvidersServiceMock.findActiveApiKeyByTypes,
      ).not.toHaveBeenCalled();
    });

    it('solo genera los audios que faltan', async () => {
      aiProvidersServiceMock.findActiveApiKeyByTypes.mockResolvedValue(
        provider,
      );
      openAIPronunciationStrategyMock.synthesize.mockResolvedValue(audio);
      pronunciationAudioStorageServiceMock.upload.mockResolvedValue(
        'https://cdn/rio.mp3',
      );

      const result = await service.fillMissingAudios([
        {
          wordEn: 'River',
          wordEs: 'Río',
          audioEnUrl: 'https://cdn/en.mp3',
          audioEsUrl: null,
        },
      ]);

      expect(openAIPronunciationStrategyMock.synthesize).toHaveBeenCalledTimes(
        1,
      );
      expect(openAIPronunciationStrategyMock.synthesize).toHaveBeenCalledWith(
        'Río',
        PronunciationLanguage.ES,
        'key',
      );
      expect(result[0]).toEqual({
        wordEn: 'River',
        wordEs: 'Río',
        audioEnUrl: 'https://cdn/en.mp3',
        audioEsUrl: 'https://cdn/rio.mp3',
      });
    });

    it('deja los audios en null si no hay proveedor OpenAI activo', async () => {
      aiProvidersServiceMock.findActiveApiKeyByTypes.mockResolvedValue(null);
      const items = [
        { wordEn: 'River', wordEs: 'Río', audioEnUrl: null, audioEsUrl: null },
      ];

      const result = await service.fillMissingAudios(items);

      expect(result).toEqual(items);
      expect(openAIPronunciationStrategyMock.synthesize).not.toHaveBeenCalled();
    });

    it('si falla un audio, conserva el resto', async () => {
      aiProvidersServiceMock.findActiveApiKeyByTypes.mockResolvedValue(
        provider,
      );
      openAIPronunciationStrategyMock.synthesize
        .mockRejectedValueOnce(new Error('429'))
        .mockResolvedValueOnce(audio);
      pronunciationAudioStorageServiceMock.upload.mockResolvedValue(
        'https://cdn/rio.mp3',
      );

      const result = await service.fillMissingAudios([
        { wordEn: 'River', wordEs: 'Río', audioEnUrl: null, audioEsUrl: null },
      ]);

      expect(result[0].audioEnUrl).toBeNull();
      expect(result[0].audioEsUrl).toBe('https://cdn/rio.mp3');
    });
  });
});
