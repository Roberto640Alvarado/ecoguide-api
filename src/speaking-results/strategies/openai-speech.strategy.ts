import { Injectable } from '@nestjs/common';
import { fetchWithTimeout } from '../../ai-providers/strategies/fetch-with-timeout.util';
import { SpeechAudio } from '../types/speech-synthesis.type';

const OPENAI_SPEECH_URL = 'https://api.openai.com/v1/audio/speech';
// OpenAI anuncia el retiro de gpt-4o-mini-tts para el 6 de enero de 2027:
// antes de esa fecha hay que migrar al modelo de voz que recomienden.
const OPENAI_SPEECH_MODEL = 'gpt-4o-mini-tts';
// "marin" y "cedar" son las voces que OpenAI recomienda por calidad.
const OPENAI_SPEECH_VOICE = 'marin';
const SPEECH_TIMEOUT_MS = 20_000;

/** Voz neuronal de OpenAI (`/v1/audio/speech`), devuelve MP3. */
@Injectable()
export class OpenAISpeechStrategy {
  async synthesize(text: string, apiKey: string): Promise<SpeechAudio> {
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
