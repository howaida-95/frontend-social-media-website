import api from "@/api/axios";
import { messageEndpoints } from "@/features/messages/api/message.endpoints";
import { uploadService } from "@/features/uploads/api/upload.service";
import type {
  Conversation,
  MessageItem,
  PageResponse,
  ReadConversationResponse,
} from "@/features/messages/types/message.types";
import type { UploadedImage } from "@/features/uploads/types/upload.types";

const DEFAULT_CONVERSATION_LIMIT = 20;
const DEFAULT_MESSAGE_LIMIT = 30;

export const messageService = {
  getConversations: async (
    cursor?: string | null,
  ): Promise<PageResponse<Conversation>> => {
    const response = await api.get<PageResponse<Conversation>>(
      messageEndpoints.CONVERSATIONS,
      {
        params: {
          limit: DEFAULT_CONVERSATION_LIMIT,
          ...(cursor ? { cursor } : {}),
        },
      },
    );
    return response.data;
  },

  getMessages: async (
    userId: number,
    cursor?: string | null,
  ): Promise<PageResponse<MessageItem>> => {
    const response = await api.get<PageResponse<MessageItem>>(
      messageEndpoints.MESSAGES(userId),
      {
        params: {
          limit: DEFAULT_MESSAGE_LIMIT,
          ...(cursor ? { cursor } : {}),
        },
      },
    );
    return response.data;
  },

  sendMessage: async (
    userId: number,
    payload: { text?: string; uploadId?: number },
  ): Promise<MessageItem> => {
    const response = await api.post<{ success: boolean; data: MessageItem }>(
      messageEndpoints.SEND(userId),
      payload,
    );
    return response.data.data;
  },

  markConversationRead: async (
    userId: number,
  ): Promise<ReadConversationResponse["data"]> => {
    const response = await api.post<ReadConversationResponse>(
      messageEndpoints.READ(userId),
    );
    return response.data.data;
  },

  uploadImage: (file: File): Promise<UploadedImage> =>
    uploadService.uploadImage(file, 'message'),
};
