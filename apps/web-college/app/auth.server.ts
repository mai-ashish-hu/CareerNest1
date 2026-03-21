import { createAuthHelpers } from '@careernest/lib/auth.server';

export const { getSession, commitSession, destroySession, createUserSession, getUserSession, requireUserSession, logout } = createAuthHelpers('college', {
	allowedRoles: ['tpo', 'tpo_assistant', 'super_admin'],
});
