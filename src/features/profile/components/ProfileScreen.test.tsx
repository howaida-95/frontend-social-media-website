import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/__tests__/mocks/server';
import { TEST_API_BASE_URL } from '@/__tests__/constants';
import { createTestQueryClient, createWrapper } from '@/features/feed/test-utils';
import ProfileScreen from '@/features/profile/components/ProfileScreen';

const { updateUser } = vi.hoisted(() => ({ updateUser: vi.fn() }));

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      firstName: 'John',
      lastName: 'Warren',
      username: 'john_warren',
      avatar: null,
      coverPhoto: null,
      bio: null,
      location: null,
      isPrivate: false,
    },
    updateUser,
    isLoading: false,
  }),
}));

describe('ProfileScreen', () => {
  let updatedProfile: unknown;
  let profileData: Record<string, unknown>;
  let requestedTabs: string[];

  beforeEach(() => {
    updatedProfile = undefined;
    requestedTabs = [];
    profileData = {
      id: 1,
      firstName: 'John',
      lastName: 'Warren',
      username: 'john_warren',
      avatar: null,
      coverPhoto: null,
      bio: 'A profile bio',
      location: 'San Francisco',
      isPrivate: false,
      emailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      postCount: 3,
      followerCount: 12,
      followingCount: 8,
    };
    updateUser.mockClear();
    server.use(
      http.get(`${TEST_API_BASE_URL}/users/1`, () =>
        HttpResponse.json({ success: true, data: profileData }),
      ),
      http.get(`${TEST_API_BASE_URL}/users/1/posts`, ({ request }) => {
        requestedTabs.push(
          new URL(request.url).searchParams.get('tab') ?? 'posts',
        );
        return HttpResponse.json({
          data: [],
          pagination: { nextCursor: null, hasMore: false },
        });
      }),
      http.patch(`${TEST_API_BASE_URL}/users/me`, async ({ request }) => {
        updatedProfile = await request.json();
        profileData = {
          ...profileData,
          ...(updatedProfile as Record<string, unknown>),
        };
        return HttpResponse.json({
          success: true,
          data: {
            id: 1,
            firstName: 'Jane',
            lastName: 'Doe',
            username: 'jane_doe',
            avatar: null,
            coverPhoto: null,
            bio: 'A new bio',
            location: 'New York, NY',
            isPrivate: true,
            email: 'john@example.com',
            emailVerified: true,
            provider: 'local',
            googleId: null,
            role: 'user',
            isActive: true,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        });
      }),
    );
  });

  it('shows profile details and switches between the content tabs', async () => {
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter>
        <ProfileScreen />
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    expect(await screen.findByRole('heading', { name: /John Warren/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Verified account')).toBeInTheDocument();
    expect(screen.getByLabelText('Profile statistics')).toHaveTextContent(
      '3 Posts12 Followers8 Following',
    );
    expect(screen.getByText('A profile bio')).toBeInTheDocument();
    expect(screen.getByText(/Joined/)).toBeInTheDocument();
    expect(await screen.findByText('No posts yet.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Media' }));
    await waitFor(() => expect(requestedTabs).toContain('media'));
    expect(await screen.findByText('No media to show.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Likes' }));
    await waitFor(() => expect(requestedTabs).toContain('likes'));
    expect(await screen.findByText('No liked posts yet.')).toBeInTheDocument();
  });

  it('opens the editor and saves profile fields', async () => {
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter>
        <ProfileScreen />
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Jane Doe' },
    });
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'jane_doe' },
    });
    fireEvent.change(screen.getByLabelText('Bio'), {
      target: { value: 'A new bio' },
    });
    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'New York, NY' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /Private account/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Profile updated.')).toBeInTheDocument();
    expect(updatedProfile).toEqual({
      firstName: 'Jane',
      lastName: 'Doe',
      username: 'jane_doe',
      bio: 'A new bio',
      location: 'New York, NY',
      isPrivate: true,
    });
    expect(updateUser).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('uploads profile and cover images before saving their IDs', async () => {
    const uploadedPurposes: string[] = [];
    server.use(
      http.post(`${TEST_API_BASE_URL}/uploads/image`, async ({ request }) => {
        const formData = await request.formData();
        const purpose = String(formData.get('purpose'));
        uploadedPurposes.push(purpose);
        const id = purpose === 'avatar' ? 41 : 42;
        return HttpResponse.json(
          {
            success: true,
            data: {
              id,
              uploadId: id,
              url: `http://localhost:5000/uploads/${purpose}.png`,
              purpose,
            },
          },
          { status: 201 },
        );
      }),
    );

    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:profile-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const queryClient = createTestQueryClient();
    render(
      <MemoryRouter>
        <ProfileScreen />
      </MemoryRouter>,
      { wrapper: createWrapper(queryClient) },
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
    fireEvent.change(screen.getByLabelText('Select profile picture'), {
      target: { files: [new File(['avatar'], 'avatar.png', { type: 'image/png' })] },
    });
    fireEvent.change(screen.getByLabelText('Select cover photo'), {
      target: { files: [new File(['cover'], 'cover.png', { type: 'image/png' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await screen.findByText('Profile updated.');
    expect(uploadedPurposes.sort()).toEqual(['avatar', 'cover']);
    expect(updatedProfile).toMatchObject({
      avatarUploadId: 41,
      coverUploadId: 42,
    });
    expect(createObjectURL).toHaveBeenCalledTimes(2);
  });
});
