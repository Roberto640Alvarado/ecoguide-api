import { Badge } from '@prisma/client';

/**
 * Una insignia ya otorgada a un estudiante, con los datos del otorgamiento
 * (StudentBadge) que necesita el certificado: cuándo se ganó, en qué área y
 * el id del otorgamiento, que funciona como folio del certificado.
 */
export interface EarnedBadgeRecord {
  certificateId: string;
  earnedAt: Date;
  protectedAreaName: string;
  badge: Badge;
}
