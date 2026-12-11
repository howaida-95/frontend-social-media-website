export type UploadPurpose =
  | 'avatar'
  | 'cover'
  | 'post'
  | 'story'
  | 'message';

export interface UploadedImage {
  id: number;
  uploadId: number;
  url: string;
  purpose: UploadPurpose;
}

export interface UploadImageResponse {
  success: boolean;
  data: UploadedImage;
}
