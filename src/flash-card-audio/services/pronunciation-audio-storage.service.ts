import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

const PRONUNCIATION_AUDIO_FOLDER = 'flash-cards/pronunciations';

/**
 * Sube a Cloudinary el MP3 de una pronunciación generada en el servidor (un
 * Buffer, no un archivo Multer como en UploadFilesService). Cloudinary
 * clasifica el audio bajo resource_type "video".
 */
@Injectable()
export class PronunciationAudioStorageService {
  constructor(configService: ConfigService) {
    cloudinary.config({
      cloud_name: configService.getOrThrow<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: configService.getOrThrow<string>('CLOUDINARY_API_KEY'),
      api_secret: configService.getOrThrow<string>('CLOUDINARY_API_SECRET'),
    });
  }

  async upload(buffer: Buffer): Promise<string> {
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: PRONUNCIATION_AUDIO_FOLDER, resource_type: 'video' },
        (error, uploadResult) => {
          if (error || !uploadResult) {
            reject(
              error instanceof Error
                ? error
                : new Error('Cloudinary no devolvió el audio subido.'),
            );
            return;
          }

          resolve(uploadResult);
        },
      );

      uploadStream.end(buffer);
    });

    return result.secure_url;
  }
}
