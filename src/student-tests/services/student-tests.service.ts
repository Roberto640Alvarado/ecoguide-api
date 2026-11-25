import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { QuestionType, StudentTest } from '@prisma/client';
import { StudentTestsRepository } from '../repositories/student-tests.repository';
import { SubmitTestDto } from '../dto/submit-test.dto';
import { StudentTestResponseDoc } from '../doc/student-test-response.doc';
import { StudentTestConfigDoc } from '../doc/student-test-config.doc';
import { TeacherStudentTestResponseDoc } from '../doc/teacher-student-test-response.doc';
import {
  AnswerData,
  STUDENT_TEST_SORTABLE_FIELDS,
} from '../types/student-test.type';
import { ProtectedAreasService } from '../../protected-areas/services/protected-areas.service';
import { TestsService } from '../../tests/services/tests.service';
import { TestResponseDoc } from '../../tests/doc/test-response.doc';
import { QuestionResponseDoc } from '../../tests/doc/question-response.doc';
import {
  normalizeSentence,
  shuffleWords,
  splitSentenceIntoWords,
} from '../../tests/utils/word-order.util';
import { AuthenticatedUser } from '../../common/interfaces/jwt-payload.interface';
import {
  PaginatedResult,
  parseSort,
} from '../../common/interfaces/paginated-result.interface';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

/**
 * Calcula la nota final del estudiante para el examen de un área: valida
 * intentos disponibles contra `Test.maxAttempts`, califica cada respuesta
 * comparándola (sin distinguir mayúsculas/espacios) contra
 * `Question.correctAnswer`, suma los puntos de las preguntas acertadas y
 * determina si el intento aprueba contra `Test.passingScore`.
 *
 * La calificación ocurre SIEMPRE aquí (nunca en el cliente), incluidas las
 * preguntas WORD_ORDER: se compara palabra por palabra el orden enviado con
 * la oración correcta.
 *
 * En opción múltiple el estudiante nunca ve `correctAnswer`. En WORD_ORDER
 * la oración correcta se revela solo DESPUÉS de calificar, vía
 * `correctSentence` en los resultados.
 */
@Injectable()
export class StudentTestsService {
  constructor(
    private readonly studentTestsRepository: StudentTestsRepository,
    private readonly protectedAreasService: ProtectedAreasService,
    private readonly testsService: TestsService,
  ) {}

  /**
   * Config del examen que el estudiante necesita para resolverlo: preguntas
   * sin `correctAnswer` (ver StudentQuestionDoc) más cuántos intentos ya
   * usó/le quedan, para que la UI pueda bloquear el botón de envío si ya
   * agotó `maxAttempts` antes de que intente enviar nada.
   */
  async getConfig(
    protectedAreaId: string,
    studentId: string,
    requester: AuthenticatedUser,
  ): Promise<StudentTestConfigDoc> {
    await this.protectedAreasService.findByIdOrThrow(
      protectedAreaId,
      requester,
    );

    const test = await this.testsService.findByProtectedArea(protectedAreaId);

    if (!test || !test.isActive) {
      throw new NotFoundException(
        'Esta área protegida no tiene un examen configurado.',
      );
    }

    const attemptsUsed =
      await this.studentTestsRepository.countByStudentAndTest(
        studentId,
        test.id,
      );

    return plainToInstance(
      StudentTestConfigDoc,
      {
        id: test.id,
        protectedAreaId: test.protectedAreaId,
        title: test.title,
        description: test.description,
        maxAttempts: test.maxAttempts,
        passingScore: test.passingScore,
        attemptsUsed,
        attemptsRemaining: Math.max(0, test.maxAttempts - attemptsUsed),
        questions: test.questions.map((question) =>
          this.toStudentQuestion(question),
        ),
      },
      { excludeExtraneousValues: true },
    );
  }

  /**
   * Arma la representación del estudiante de una pregunta. En WORD_ORDER
   * deriva las palabras de la oración correcta y las baraja (en cada
   * petición), así el orden correcto nunca viaja al cliente.
   */
  private toStudentQuestion(question: QuestionResponseDoc) {
    const isWordOrder = question.type === QuestionType.WORD_ORDER;

    return {
      id: question.id,
      type: question.type ?? QuestionType.MULTIPLE_CHOICE,
      question: question.question,
      imageUrl: question.imageUrl ?? null,
      options: isWordOrder ? [] : question.options,
      words: isWordOrder
        ? shuffleWords(splitSentenceIntoWords(question.correctAnswer))
        : [],
      score: question.score,
    };
  }

  async submit(
    dto: SubmitTestDto,
    studentId: string,
    requester: AuthenticatedUser,
  ): Promise<StudentTestResponseDoc> {
    await this.protectedAreasService.findByIdOrThrow(
      dto.protectedAreaId,
      requester,
    );

    const test = await this.testsService.findByProtectedArea(
      dto.protectedAreaId,
    );

    if (!test || !test.isActive) {
      throw new NotFoundException(
        'Esta área protegida no tiene un examen configurado.',
      );
    }

    const attemptsUsed =
      await this.studentTestsRepository.countByStudentAndTest(
        studentId,
        test.id,
      );

    if (attemptsUsed >= test.maxAttempts) {
      throw new BadRequestException(
        'Ya alcanzaste el número máximo de intentos para este examen.',
      );
    }

    const { answers, score } = this.gradeAnswers(dto, test);
    const attempt = attemptsUsed + 1;

    const created = await this.studentTestsRepository.create({
      studentId,
      protectedAreaId: dto.protectedAreaId,
      testId: test.id,
      attempt,
      score,
      answers,
    });

    return this.toResponseDoc(created, test.passingScore);
  }

  async findByArea(
    protectedAreaId: string,
    studentId: string,
    requester: AuthenticatedUser,
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<StudentTestResponseDoc>> {
    await this.protectedAreasService.findByIdOrThrow(
      protectedAreaId,
      requester,
    );

    const test = await this.testsService.findByProtectedArea(protectedAreaId);
    const passingScore = test?.passingScore ?? 0;

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const { field: sortField, order: sortOrder } = parseSort(
      query.sort,
      STUDENT_TEST_SORTABLE_FIELDS,
      'createdAt',
    );

    const { items, total } =
      await this.studentTestsRepository.findAllByStudentAndArea(
        studentId,
        protectedAreaId,
        { page, limit, sortField, sortOrder },
      );

    return {
      items: items.map((item) => this.toResponseDoc(item, passingScore)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  /**
   * Variante para el docente: mismos intentos que findByArea, pero con el
   * detalle completo de cada respuesta (texto de la pregunta, opciones y
   * `correctAnswer` incluidos vía TeacherStudentTestResponseDoc) — el
   * estudiante nunca recibe esto, solo el docente (ver StudentTestsController,
   * rutas `teacher/...`).
   */
  async findByAreaForTeacher(
    protectedAreaId: string,
    studentId: string,
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<TeacherStudentTestResponseDoc>> {
    const test = await this.testsService.findByProtectedArea(protectedAreaId);

    if (!test) {
      throw new NotFoundException(
        'Esta área protegida no tiene un examen configurado.',
      );
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const { field: sortField, order: sortOrder } = parseSort(
      query.sort,
      STUDENT_TEST_SORTABLE_FIELDS,
      'createdAt',
    );

    const { items, total } =
      await this.studentTestsRepository.findAllByStudentAndArea(
        studentId,
        protectedAreaId,
        { page, limit, sortField, sortOrder },
      );

    const questionsById = new Map(test.questions.map((q) => [q.id, q]));

    return {
      items: items.map((item) =>
        this.toTeacherResponseDoc(item, test.passingScore, questionsById),
      ),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  /**
   * Resumen liviano (sin paginar) usado por StudentProgress: cuántos
   * intentos ya usó el estudiante en el examen del área y su mejor nota.
   */
  async getSummaryByStudentAndTest(
    testId: string,
    studentId: string,
  ): Promise<{ attemptsUsed: number; bestScore: number | null }> {
    return this.studentTestsRepository.getSummaryByStudentAndTest(
      studentId,
      testId,
    );
  }

  /**
   * Valida que las respuestas enviadas correspondan exactamente (mismo
   * número, mismos ids, sin duplicados) a las preguntas del examen, y
   * califica cada una. La comparación normaliza espacios y mayúsculas para
   * no penalizar diferencias triviales de formato.
   */
  private gradeAnswers(
    dto: SubmitTestDto,
    test: TestResponseDoc,
  ): { answers: AnswerData[]; score: number } {
    const validQuestionIds = new Set(test.questions.map((q) => q.id));
    const answeredQuestionIds = new Set(dto.answers.map((a) => a.questionId));

    if (
      dto.answers.length !== test.questions.length ||
      answeredQuestionIds.size !== dto.answers.length ||
      dto.answers.some((answer) => !validQuestionIds.has(answer.questionId))
    ) {
      throw new BadRequestException(
        'Debes responder cada pregunta del examen exactamente una vez.',
      );
    }

    let score = 0;
    const answers: AnswerData[] = test.questions.map((question) => {
      const answer = dto.answers.find((a) => a.questionId === question.id)!;
      const isWordOrder = question.type === QuestionType.WORD_ORDER;
      const isCorrect = isWordOrder
        ? this.isWordOrderCorrect(answer.studentAnswer, question.correctAnswer)
        : this.normalize(answer.studentAnswer) ===
          this.normalize(question.correctAnswer);

      if (isCorrect) {
        score += question.score;
      }

      return {
        questionId: question.id,
        studentAnswer: isWordOrder
          ? normalizeSentence(answer.studentAnswer)
          : answer.studentAnswer,
        isCorrect,
        correctSentence: isWordOrder
          ? normalizeSentence(question.correctAnswer)
          : null,
      };
    });

    return { answers, score };
  }

  /**
   * Compara palabra por palabra (mismo número de palabras y mismo orden),
   * sin distinguir mayúsculas ni espacios extra.
   */
  private isWordOrderCorrect(
    studentSentence: string,
    correctSentence: string,
  ): boolean {
    const studentWords = splitSentenceIntoWords(studentSentence);
    const correctWords = splitSentenceIntoWords(correctSentence);

    return (
      studentWords.length === correctWords.length &&
      studentWords.every(
        (word, index) =>
          this.normalize(word) === this.normalize(correctWords[index]),
      )
    );
  }

  private normalize(value: string): string {
    return value.trim().toLowerCase();
  }

  private toResponseDoc(
    studentTest: StudentTest,
    passingScore: number,
  ): StudentTestResponseDoc {
    return plainToInstance(
      StudentTestResponseDoc,
      {
        ...studentTest,
        passingScore,
        passed: studentTest.score >= passingScore,
      },
      { excludeExtraneousValues: true },
    );
  }

  private toTeacherResponseDoc(
    studentTest: StudentTest,
    passingScore: number,
    questionsById: Map<string, QuestionResponseDoc>,
  ): TeacherStudentTestResponseDoc {
    return plainToInstance(
      TeacherStudentTestResponseDoc,
      {
        ...studentTest,
        passingScore,
        passed: studentTest.score >= passingScore,
        answers: studentTest.answers.map((answer) => {
          const question = questionsById.get(answer.questionId);

          return {
            questionId: answer.questionId,
            type: question?.type ?? QuestionType.MULTIPLE_CHOICE,
            question: question?.question ?? '',
            imageUrl: question?.imageUrl ?? null,
            options: question?.options ?? [],
            correctAnswer: question?.correctAnswer ?? '',
            studentAnswer: answer.studentAnswer,
            isCorrect: answer.isCorrect,
            points: question?.score ?? 0,
          };
        }),
      },
      { excludeExtraneousValues: true },
    );
  }
}
