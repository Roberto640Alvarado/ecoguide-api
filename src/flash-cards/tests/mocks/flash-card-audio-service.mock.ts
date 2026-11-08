import { VocabularyItemData } from '../../types/find-flash-cards-params.type';

export const flashCardAudioServiceMock = {
  // Por defecto devuelve la lista tal cual (como si ya tuviera audio).
  fillMissingAudios: jest.fn((items: VocabularyItemData[]) =>
    Promise.resolve(items),
  ),
};
