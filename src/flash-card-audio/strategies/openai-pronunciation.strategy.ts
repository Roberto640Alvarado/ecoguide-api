import { Injectable } from '@nestjs/common';
import { fetchWithTimeout } from '../../ai-providers/strategies/fetch-with-timeout.util';
import { PronunciationLanguage } from '../enums/pronunciation-language.enum';
import { PronunciationAudio } from '../types/pronunciation-audio.type';

const OPENAI_SPEECH_URL = 'https://api.openai.com/v1/audio/speech';
// Mismo modelo y voz que la llamada de speaking (ver OpenAISpeechStrategy en
// speaking-results). OpenAI anuncia su retiro para el 6 de enero de 2027.
const OPENAI_SPEECH_MODEL = 'gpt-4o-mini-tts';
const OPENAI_SPEECH_VOICE = 'marin';
const SPEECH_TIMEOUT_MS = 20_000;

/**
 * Con una sola palabra el modelo puede confundir el idioma ("pan", "sol",
 * "general"), así que se le indica explícitamente con qué acento leerla.
 */
const PRONUNCIATION_INSTRUCTIONS: Record<PronunciationLanguage, string> = {
  [PronunciationLanguage.EN]:
    'Pronounce this word or short phrase in clear, natural American English, at a slightly slow pace, as a vocabulary example for a language learner.',
  [PronunciationLanguage.ES]:
    'Pronuncia esta palabra o frase corta en español latinoamericano neutro, de forma clara, natural y un poco pausada, como ejemplo de vocabulario para un estudiante.',
};

/** Voz neuronal de OpenAI (`/v1/audio/speech`) para pronunciar vocabulario. */
@Injectable()
export class OpenAIPronunciationStrategy {
  async synthesize(
    text: string,
    language: PronunciationLanguage,
    apiKey: string,
  ): Promise<PronunciationAudio> {
    const response = await fetchWithTimeout(
      OPENAI_SPEECH_URL,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: OPENAI_SPEECH_MODEL,
          voice: OPENAI_SPEECH_VOICE,
          input: text,
          instructions: PRONUNCIATION_INSTRUCTIONS[language],
          response_format: 'mp3',
        }),
      },
      SPEECH_TIMEOUT_MS,
    );

    if (!response.ok) {
      throw new Error(`respondió ${response.status}: ${await response.text()}`);
    }

    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      mimeType: 'audio/mpeg',
    };
  }
}
