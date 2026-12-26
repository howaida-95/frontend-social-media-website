import api from '@/api/axios';
import { uploadEndpoints } from '@/features/uploads/api/upload.endpoints';
import type {
  UploadImageResponse,
  UploadPurpose,
} from '@/features/uploads/types/upload.types';

export const uploadService = {
  uploadImage: async (file: File, purpose: UploadPurpose) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('purpose', purpose);
    const response = await api.post<UploadImageResponse>(
      uploadEndpoints.IMAGE,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return response.data.data;
  },
};
