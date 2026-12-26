import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { server } from "@/__tests__/mocks/server";
import { TEST_API_BASE_URL } from "@/__tests__/constants";
import { createTestQueryClient, createWrapper } from "@/features/feed/test-utils";
import ChatBox from "@/features/messages/components/ChatScreen";
import type { MessageItem } from "@/features/messages/types/message.types";

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: 1, firstName: "Current", lastName: "User", username: "current" },
    isLoading: false,
  }),
}));

vi.mock("@/features/messages/hooks/useMessageEvents", () => ({
  useMessageEvents: () => ({ isConnected: true }),
}));

const peer = {
  id: 2,
  firstName: "John",
  lastName: "Warren",
  username: "john_warren",
  avatar: null,
  bio: null,
};

describe("ChatBox", () => {
  let messages: MessageItem[];

  beforeEach(() => {
    messages = [
      {
        id: 10,
        senderId: 2,
        receiverId: 1,
        text: "Hello there",
        imageUrl: null,
        uploadId: null,
        isRead: true,
        createdAt: "2026-11-11T12:00:00.000Z",
        sender: peer,
      },
    ];
    server.use(
      http.get(`${TEST_API_BASE_URL}/messages/conversations`, () =>
        HttpResponse.json({
          success: true,
          data: [
            {
              id: 2,
              peer,
              latestMessage: {
                id: 10,
                senderId: 2,
                receiverId: 1,
                text: "Hello there",
                imageUrl: null,
                uploadId: null,
                isRead: true,
                createdAt: "2026-11-11T12:00:00.000Z",
              },
              unreadCount: 0,
              createdAt: "2026-11-11T12:00:00.000Z",
            },
          ],
          pagination: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get(`${TEST_API_BASE_URL}/messages/2`, () =>
        HttpResponse.json({
          success: true,
          data: messages,
          pagination: { nextCursor: null, hasMore: false },
        }),
      ),
      http.post(`${TEST_API_BASE_URL}/messages/2/read`, () =>
        HttpResponse.json({
          success: true,
          data: { peerId: 2, unreadCount: 0, readThroughMessageId: null },
        }),
      ),
      http.post(`${TEST_API_BASE_URL}/messages/2`, async ({ request }) => {
        const payload = (await request.json()) as { text?: string };
        const message: MessageItem = {
          id: 11,
          senderId: 1,
          receiverId: 2,
          text: payload.text ?? null,
          imageUrl: null,
          uploadId: null,
          isRead: false,
          createdAt: "2026-11-11T12:01:00.000Z",
          sender: {
            id: 1,
            firstName: "Current",
            lastName: "User",
            username: "current",
            avatar: null,
          },
        };
        messages = [...messages, message];
        return HttpResponse.json({ success: true, data: message }, { status: 201 });
      }),
    );
  });

  it("loads the thread and sends a text message", async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: "/chat/2", state: { peer } },
        ]}
      >
        <Routes>
          <Route path="/chat/:id" element={<ChatBox />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(await screen.findByText("Hello there")).toBeInTheDocument();
    const composer = screen.getByRole("textbox", { name: "Type a message" });
    await user.type(composer, "Thanks!");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => {
      expect(screen.getByText("Thanks!")).toBeInTheDocument();
    });
    expect(composer).toHaveValue("");
  });
});
