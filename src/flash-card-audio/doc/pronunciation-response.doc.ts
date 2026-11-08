import { ApiProperty } from '@nestjs/swagger';

export class PronunciationResponseDoc {
  @ApiProperty({
    example:
      'https://res.cloudinary.com/demo/video/upload/v1234567890/flash-cards/pronunciations/abc123.mp3',
  })
  url: string;
}
