import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { QuestionType, Test } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { TestsRepository } from '../repositories/tests.repository';
import { CreateTestDto } from '../dto/create-test.dto';
import { CreateQuestionDto } from '../dto/create-question.dto';
import { UpdateTestDto } from '../dto/update-test.dto';
import { TestResponseDoc } from '../doc/test-response.doc';
import { QuestionData } from '../types/test.type';
import { ProtectedAreasService } from '../../protected-areas/services/protected-areas.service';
import {
  normalizeSentence,
  splitSentenceIntoWords,
  WORD_ORDER_MAX_WORDS,
  WORD_ORDER_MIN_WORDS,
} from '../utils/word-order.util';
import {
  countBlanks,
  isTrueFalseAnswer,
  TRUE_FALSE_ANSWERS,
} from '../utils/question-rules.util';

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

/**
 * Contiene toda la lógica de negocio del examen del docente. Es 1:1 con el
 * área protegida (igual patrón que SpeakingPractice/ChatbotConfig), pero con
 * N preguntas embebidas (composite type `Question`).
 *
 * Valida que `passingScore` no supere la suma de puntos de todas las
 * preguntas y, según el tipo de cada pregunta:
 * - MULTIPLE_CHOICE: que `correctAnswer` sea una de las `options`.
 * - WORD_ORDER: que la oración correcta tenga entre WORD_ORDER_MIN_WORDS y
 *   WORD_ORDER_MAX_WORDS palabras.
 * - FILL_IN_BLANK: que el enunciado tenga exactamente un espacio "___" y que
 *   `correctAnswer` sea una de las fichas (`options`).
 * - TRUE_FALSE: que `correctAnswer` sea "true" o "false".
 * Evita guardar un examen imposible de aprobar o con preguntas sin una
 * respuesta correcta alcanzable.
 */
@Injectable()
export class TestsService {
  constructor(
    private readonly testsRepository: TestsRepository,
    private readonly protectedAreasService: ProtectedAreasService,
  ) {}

  async findByProtectedArea(
    protectedAreaId: string,
  ): Promise<TestResponseDoc | null> {
    const areaExists =
      await this.protectedAreasService.existsById(protectedAreaId);

    if (!areaExists) {
      throw new NotFoundException('Área protegida no encontrada.');
    }

    const test =
      await this.testsRepository.findByProtectedAreaId(protectedAreaId);

    return test ? this.toResponseDoc(test) : null;
  }

  async findByIdOrThrow(id: string): Promise<TestResponseDoc> {
    const test = await this.getTestOrThrow(id);

    return this.toResponseDoc(test);
  }

  async create(dto: CreateTestDto): Promise<TestResponseDoc> {
    const areaExists = await this.protectedAreasService.existsById(
      dto.protectedAreaId,
    );

    if (!areaExists) {
      throw new NotFoundException('Área protegida no encontrada.');
    }

    const existing = await this.testsRepository.findByProtectedAreaId(
      dto.protectedAreaId,
    );

    if (existing) {
      throw new ConflictException(
        'Esta área protegida ya tiene un examen configurado. Edítalo en vez de crear otro.',
      );
    }

    const questions = dto.questions.map((question) =>
      this.toQuestionData(question),
    );

    this.validateQuestionsAndPassingScore(questions, dto.passingScore);

    const test = await this.testsRepository.create({
      protectedAreaId: dto.protectedAreaId,
      title: dto.title,
      description: dto.description,
      maxAttempts: dto.maxAttempts,
      passingScore: dto.passingScore,
      questions,
      isActive: dto.isActive,
    });

    return this.toResponseDoc(test);
  }

  async update(id: string, dto: UpdateTestDto): Promise<TestResponseDoc> {
    const existing = await this.getTestOrThrow(id);

    const questions = dto.questions
      ? dto.questions.map((question) => this.toQuestionData(question))
      : (existing.questions as QuestionData[]);
    const passingScore = dto.passingScore ?? existing.passingScore;

    this.validateQuestionsAndPassingScore(questions, passingScore);

    const updated = await this.testsRepository.update(id, {
      title: dto.title,
      description: dto.description,
      maxAttempts: dto.maxAttempts,
      passingScore: dto.passingScore,
      questions: dto.questions ? questions : undefined,
      isActive: dto.isActive,
    });

    return this.toResponseDoc(updated);
  }

  async deactivate(id: string): Promise<void> {
    await this.getTestOrThrow(id);
    await this.testsRepository.deactivate(id);
  }

  private validateQuestionsAndPassingScore(
    questions: QuestionData[],
    passingScore: number,
  ): void {
    for (const question of questions) {
      this.validateQuestion(question);
    }

    const totalScore = questions.reduce((sum, q) => sum + q.score, 0);

    if (passingScore > totalScore) {
      throw new BadRequestException(
        `El puntaje mínimo (${passingScore}) no puede ser mayor al puntaje total posible (${totalScore}).`,
      );
    }
  }

  private validateQuestion(question: QuestionData): void {
    if (question.type === QuestionType.WORD_ORDER) {
      const wordCount = splitSentenceIntoWords(question.correctAnswer).length;

      if (
        wordCount < WORD_ORDER_MIN_WORDS ||
        wordCount > WORD_ORDER_MAX_WORDS
      ) {
        throw new BadRequestException(
          `La oración correcta de "${question.question}" debe tener entre ${WORD_ORDER_MIN_WORDS} y ${WORD_ORDER_MAX_WORDS} palabras.`,
        );
      }

      return;
    }

    if (question.type === QuestionType.TRUE_FALSE) {
      if (!isTrueFalseAnswer(question.correctAnswer)) {
        throw new BadRequestException(
          `La respuesta correcta de "${question.question}" debe ser verdadero ("true") o falso ("false").`,
        );
      }

      return;
    }

    if (
      question.type === QuestionType.FILL_IN_BLANK &&
      countBlanks(question.question) !== 1
    ) {
      throw new BadRequestException(
        `La oración "${question.question}" debe tener exactamente un espacio marcado con ___.`,
      );
    }

    if (question.options.length < 2) {
      throw new BadRequestException(
        `La pregunta "${question.question}" necesita al menos 2 opciones.`,
      );
    }

    if (!question.options.includes(question.correctAnswer)) {
      throw new BadRequestException(
        `La respuesta correcta de "${question.question}" debe ser una de sus opciones.`,
      );
    }
  }

  /**
   * En TRUE_FALSE las `options` siempre son ["true", "false"] y la respuesta
   * se guarda en minúsculas.
   *
   * En WORD_ORDER las `options` se guardan vacías: las palabras se derivan
   * de `correctAnswer` y se desordenan al servir el examen al estudiante
   * (ver StudentTestsService.getConfig), así el orden correcto nunca viaja
   * en la representación del estudiante.
   */
  private toQuestionData(dto: CreateQuestionDto): QuestionData {
    const type = dto.type ?? QuestionType.MULTIPLE_CHOICE;

    return {
      id: randomUUID(),
      type,
      question: dto.question,
      imageUrl: dto.imageUrl ?? null,
      options: this.resolveOptions(type, dto.options),
      correctAnswer: this.resolveCorrectAnswer(type, dto.correctAnswer),
      score: dto.score,
    };
  }

  private resolveOptions(
    type: QuestionType,
    options: string[] | undefined,
  ): string[] {
    switch (type) {
      case QuestionType.WORD_ORDER:
        return [];
      case QuestionType.TRUE_FALSE:
        return [...TRUE_FALSE_ANSWERS];
      default:
        return options ?? [];
    }
  }

  private resolveCorrectAnswer(type: QuestionType, correctAnswer: string) {
    switch (type) {
      case QuestionType.WORD_ORDER:
        return normalizeSentence(correctAnswer);
      case QuestionType.TRUE_FALSE:
        return correctAnswer.trim().toLowerCase();
      default:
        return correctAnswer;
    }
  }

  private toResponseDoc(test: Test): TestResponseDoc {
    return plainToInstance(TestResponseDoc, test, {
      excludeExtraneousValues: true,
    });
  }

  private async getTestOrThrow(id: string): Promise<Test> {
    if (!OBJECT_ID_REGEX.test(id)) {
      throw new BadRequestException('El id proporcionado no es válido.');
    }

    const test = await this.testsRepository.findById(id);

    if (!test) {
      throw new NotFoundException('Examen no encontrado.');
    }

    return test;
  }
}
