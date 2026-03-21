import type {
    StudentAchievement,
    StudentEducation,
    StudentExperience,
    StudentProfileResponse,
    StudentProject,
    UpdateStudentProfileInput,
} from '@careernest/shared';

export type EditableStudentProfile = Required<
    Pick<
        UpdateStudentProfileInput,
        'headline' | 'about' | 'city' | 'cgpa' | 'profilePicture'
    >
> & {
    skills: string[];
    achievements: Array<Omit<StudentAchievement, 'id'>>;
    education: Array<Omit<StudentEducation, 'id'>>;
    experience: Array<Omit<StudentExperience, 'id'>>;
    projects: Array<Omit<StudentProject, 'id'>>;
};

export function emptyAchievement(): Omit<StudentAchievement, 'id'> {
    return {
        title: '',
        description: '',
        certificateUrl: '',
    };
}

export function emptyEducation(): Omit<StudentEducation, 'id'> {
    return {
        level: '',
        institution: '',
        board: '',
        department: '',
        marks: '',
        year: '',
    };
}

export function emptyExperience(): Omit<StudentExperience, 'id'> {
    return {
        title: '',
        company: '',
        description: '',
        start: '',
        end: '',
        certificateUrl: '',
    };
}

export function emptyProject(): Omit<StudentProject, 'id'> {
    return {
        title: '',
        shortDescription: '',
        technologiesUsed: [],
        projectUrl: '',
        repositoryUrl: '',
    };
}

export function buildEditableProfile(profile: StudentProfileResponse): EditableStudentProfile {
    return {
        headline: profile.summary.headline || '',
        about: profile.summary.about || '',
        city: profile.summary.city || '',
        cgpa: profile.summary.cgpa || '',
        profilePicture: normalizeProfilePictureUrl(profile.summary.profilePicture),
        skills: [...(profile.summary.skills || [])],
        achievements: profile.achievements.map(({ id: _id, ...achievement }) => achievement),
        education: profile.education.map(({ id: _id, ...education }) => education),
        experience: profile.experience.map(({ id: _id, ...experience }) => experience),
        projects: profile.projects.map(({ id: _id, ...project }) => project),
    };
}

export function parseJsonArray<T>(value: FormDataEntryValue | null): T[] {
    if (typeof value !== 'string' || !value.trim()) return [];
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed as T[] : [];
    } catch {
        return [];
    }
}

export function getProfileInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('') || 'CN';
}

function safeDecodeUriComponent(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

export function normalizeProfilePictureUrl(value: string | null | undefined): string {
    const normalized = typeof value === 'string' ? value.trim() : '';
    if (!normalized) return '';
    if (normalized.startsWith('/api/v1/storage/')) return normalized;
    if (normalized.startsWith('/v1/storage/')) return `/api${normalized}`;

    try {
        const parsed = new URL(normalized);

        if (parsed.hostname === 'api' && parsed.pathname.startsWith('/v1/storage/')) {
            return `/api${parsed.pathname}${parsed.search}`;
        }

        if (parsed.pathname.startsWith('/api/v1/storage/')) {
            return `${parsed.pathname}${parsed.search}`;
        }
    } catch {
        // Ignore parse errors and continue trying Appwrite URL pattern normalization.
    }

    const appwriteFileMatch = normalized.match(
        /\/storage\/buckets\/([^/]+)\/files\/([^/]+)\/(view|preview)\/?(?:\?.*)?$/
    );

    if (!appwriteFileMatch) {
        return normalized;
    }

    const bucketId = safeDecodeUriComponent(appwriteFileMatch[1]);
    const fileId = safeDecodeUriComponent(appwriteFileMatch[2]);
    return `/api/v1/storage/${encodeURIComponent(bucketId)}/${encodeURIComponent(fileId)}`;
}

export function formatJoinedDate(value: string): string {
    if (!value) return '';
    return new Date(value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}
