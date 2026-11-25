import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { BadgeResponseDoc } from './badge-response.doc';

/**
 * Insignia que el estudiante YA ganó: la representación pública de la
 * insignia más los datos del otorgamiento, usados para generar su
 * certificado (fecha, área y folio).
 */
@Exclude()
export class EarnedBadgeResponseDoc extends BadgeResponseDoc {
  @Expose()
  @ApiProperty({
    description:
      'Id del otorgamiento (StudentBadge); sirve como folio del certificado.',
  })
  certificateId: string;

  @Expose()
  @ApiProperty({ description: 'Fecha en que el estudiante ganó la insignia.' })
  earnedAt: Date;

  @Expose()
  @ApiProperty({ description: 'Nombre del área protegida de la insignia.' })
  protectedAreaName: string;
}
