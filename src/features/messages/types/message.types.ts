export interface MessageUser {
  id: number;
  firstName: string;
  lastName: string;
  username: string;
  avatar: string | null;
  bio?: string | null;
}

export interface MessageItem {
  id: number;
  senderId: number;
  receiverId: number;
  text: string | null;
  imageUrl: string | null;
  uploadId: number | null;
  isRead: boolean;
  createdAt: string;
  sender: MessageUser | null;
}

export interface Conversation {
  id: number;
  peer: MessageUser;
  latestMessage: {
    id: number;
    senderId: number;
    receiverId: number;
    text: string | null;
    imageUrl: string | null;
    uploadId: number | null;
    isRead: boolean;
    createdAt: string;
  };
  unreadCount: number;
  createdAt: string;
}

export interface Pagination {
  nextCursor: string | null;
  hasMore: boolean;
}

export interface PageResponse<T> {
  success: boolean;
  data: T[];
  pagination: Pagination;
}

export interface ReadConversationResponse {
  success: boolean;
  data: {
    peerId: number;
    unreadCount: number;
    readThroughMessageId: number | null;
  };
}
