import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, LoaderCircle, X } from 'lucide-react';
import { NetworkAvatar } from '@/features/connections/components/NetworkAvatar';
import { profileService } from '@/features/profile/api/profile.service';
import type {
  MyProfileUpdate,
  PublicProfile,
} from '@/features/profile/types/profile.types';
import { getApiError } from '@/utils/error';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

interface EditProfileModalProps {
  profile: Pick<
    PublicProfile,
    | 'firstName'
    | 'lastName'
    | 'username'
    | 'avatar'
    | 'coverPhoto'
    | 'bio'
    | 'location'
    | 'isPrivate'
  >;
  isSaving: boolean;
  onClose: () => void;
  onSave: (profile: MyProfileUpdate) => Promise<void>;
}

const getName = (
  profile: Pick<PublicProfile, 'firstName' | 'lastName'>,
) =>
  `${profile.firstName} ${profile.lastName}`.trim();

export default function EditProfileModal({
  profile,
  isSaving,
  onClose,
  onSave,
}: EditProfileModalProps) {
  const [name, setName] = useState(getName(profile));
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [location, setLocation] = useState(profile.location ?? '');
  const [isPrivate, setIsPrivate] = useState(profile.isPrivate);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const isSubmitting = isSaving || isUploading;
  const displayName = getName(profile) || profile.username;

  useEffect(() => {
    if (avatarPreview) {
      return () => URL.revokeObjectURL(avatarPreview);
    }
  }, [avatarPreview]);

  useEffect(() => {
    if (coverPreview) {
      return () => URL.revokeObjectURL(coverPreview);
    }
  }, [coverPreview]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const handleImageChange = (
    event: ChangeEvent<HTMLInputElement>,
    imageType: 'avatar' | 'cover',
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setFormError('Choose a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setFormError('Images must be 5 MB or smaller.');
      return;
    }

    setFormError('');
    const preview = URL.createObjectURL(file);
    if (imageType === 'avatar') {
      setAvatarFile(file);
      setAvatarPreview(preview);
    } else {
      setCoverFile(file);
      setCoverPreview(preview);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');

    const trimmedName = name.trim();
    const [firstName, ...lastNameParts] = trimmedName.split(/\s+/);
    const lastName = lastNameParts.join(' ');
    const normalizedUsername = username.trim();

    if (!firstName || firstName.length > 100 || lastName.length > 100) {
      setFormError('Enter a name with a first name and no more than 100 characters per part.');
      return;
    }
    if (!/^[a-zA-Z0-9_]{3,50}$/.test(normalizedUsername)) {
      setFormError('Username must be 3–50 characters using letters, numbers, or underscores.');
      return;
    }

    try {
      let avatarUploadId: number | undefined;
      let coverUploadId: number | undefined;
      if (avatarFile || coverFile) {
        setIsUploading(true);
        try {
          const [avatarUpload, coverUpload] = await Promise.all([
            avatarFile ? profileService.uploadImage(avatarFile, 'avatar') : null,
            coverFile ? profileService.uploadImage(coverFile, 'cover') : null,
          ]);
          avatarUploadId = avatarUpload?.uploadId;
          coverUploadId = coverUpload?.uploadId;
        } finally {
          setIsUploading(false);
        }
      }

      const update: MyProfileUpdate = {
        firstName,
        lastName,
        username: normalizedUsername,
        bio: bio.trim() || null,
        location: location.trim() || null,
        isPrivate,
        ...(avatarUploadId !== undefined ? { avatarUploadId } : {}),
        ...(coverUploadId !== undefined ? { coverUploadId } : {}),
      };
      await onSave(update);
      onClose();
    } catch (error) {
      setFormError(getApiError(error).message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-profile-title"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-5 shadow-2xl sm:p-6"
      >
        <header className="mb-5 flex items-center justify-between">
          <h2
            id="edit-profile-title"
            className="text-xl font-bold text-(--color-content)"
          >
            Edit Profile
          </h2>
          <button
            type="button"
            aria-label="Close edit profile"
            disabled={isSubmitting}
            onClick={onClose}
            className="btn-icon"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={(event) => void handleSubmit(event)}>
          <div className="mb-4">
            <p className="mb-2 text-xs font-medium text-slate-600">
              Profile Picture
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Change profile picture"
                disabled={isSubmitting}
                onClick={() => avatarInputRef.current?.click()}
                className="relative rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
              >
                <NetworkAvatar
                  name={displayName}
                  avatar={avatarPreview ?? profile.avatar}
                  size="large"
                />
                <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white">
                  <Camera className="h-3 w-3" aria-hidden="true" />
                </span>
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                aria-label="Select profile picture"
                className="sr-only"
                onChange={(event) => handleImageChange(event, 'avatar')}
              />
            </div>
          </div>

          <div className="mb-4">
            <p className="mb-2 text-xs font-medium text-slate-600">Cover Photo</p>
            <button
              type="button"
              aria-label="Change cover photo"
              disabled={isSubmitting}
              onClick={() => coverInputRef.current?.click()}
              className="group relative h-32 w-full max-w-60 overflow-hidden rounded-md bg-gradient-to-r from-indigo-100 via-violet-100 to-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
            >
              {coverPreview || profile.coverPhoto ? (
                <img
                  src={coverPreview ?? profile.coverPhoto ?? ''}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : null}
              <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-xs font-medium text-white opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
                Change cover photo
              </span>
            </button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-label="Select cover photo"
              className="sr-only"
              onChange={(event) => handleImageChange(event, 'cover')}
            />
          </div>

          <label className="mb-3 block text-xs font-medium text-slate-600">
            Name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={201}
              autoComplete="name"
              className="mt-1.5 w-full rounded-md border border-(--color-border) px-3 py-2.5 text-sm text-(--color-content) outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          <label className="mb-3 block text-xs font-medium text-slate-600">
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              minLength={3}
              maxLength={50}
              pattern="[A-Za-z0-9_]+"
              autoComplete="username"
              className="mt-1.5 w-full rounded-md border border-(--color-border) px-3 py-2.5 text-sm text-(--color-content) outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          <label className="mb-3 block text-xs font-medium text-slate-600">
            Bio
            <textarea
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={500}
              rows={3}
              className="mt-1.5 w-full resize-y rounded-md border border-(--color-border) px-3 py-2.5 text-sm text-(--color-content) outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          <label className="mb-4 block text-xs font-medium text-slate-600">
            Location
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              maxLength={120}
              autoComplete="address-level2"
              placeholder="e.g. New York, NY"
              className="mt-1.5 w-full rounded-md border border-(--color-border) px-3 py-2.5 text-sm text-(--color-content) outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          <label className="mb-4 flex items-start gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(event) => setIsPrivate(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-indigo-600"
            />
            <span>
              <span className="font-medium">Private account</span>
              <span className="mt-0.5 block text-slate-500">
                New followers must be approved.
              </span>
            </span>
          </label>

          {formError ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {formError}
            </p>
          ) : null}

          <footer className="flex justify-end gap-2 border-t border-(--color-border) pt-4">
            <button
              type="button"
              className="btn btn-outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary gap-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {isUploading ? 'Uploading…' : isSaving ? 'Saving…' : 'Save Changes'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
