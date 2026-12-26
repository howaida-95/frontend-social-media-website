import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/__tests__/mocks/server";
import { TEST_API_BASE_URL } from "@/__tests__/constants";
import { createTestQueryClient, createWrapper } from "@/features/feed/test-utils";
import Messages from "@/features/messages/components/MessagesScreen";

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: 1, firstName: "Current", lastName: "User", username: "current" },
    isLoading: false,
  }),
}));

vi.mock("@/features/messages/hooks/useMessageEvents", () => ({
  useMessageEvents: () => ({ isConnected: true }),
}));

describe("Messages page", () => {
  beforeEach(() => {
    server.use(
      http.get(`${TEST_API_BASE_URL}/messages/conversations`, () =>
        HttpResponse.json({
          success: true,
          data: [
            {
              id: 2,
              peer: {
                id: 2,
                firstName: "John",
                lastName: "Warren",
                username: "john_warren",
                avatar: null,
                bio: "Dreamer and learner",
              },
              latestMessage: {
                id: 25,
                senderId: 2,
                receiverId: 1,
                text: "See you soon",
                imageUrl: null,
                uploadId: null,
                isRead: false,
                createdAt: "2026-11-11T12:00:00.000Z",
              },
              unreadCount: 2,
              createdAt: "2026-11-11T12:00:00.000Z",
            },
          ],
          pagination: { nextCursor: null, hasMore: false },
        }),
      ),
    );
  });

  it("renders a conversation card with preview, unread count, and profile link", async () => {
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter>
        <Messages />
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(await screen.findByText("John Warren")).toBeInTheDocument();
    expect(screen.getByText("@john_warren")).toBeInTheDocument();
    expect(screen.getByText("Dreamer and learner")).toBeInTheDocument();
    expect(screen.getByText("See you soon")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View John Warren's profile" }),
    ).toHaveAttribute("href", "/profile/2");
  });
});
