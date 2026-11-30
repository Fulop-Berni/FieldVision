import type { User, UserRole } from '../entities/user.entity';

/**
 * The tenant id under which a user's data lives.
 * - For an owner: their own user id.
 * - For a worker/maintainer attached to an owner: the owner's id.
 * - For a worker/maintainer with no owner attached yet (legacy / orphan):
 *   their own id (so they see at most their own private rows).
 */
export function effectiveOwnerId(
  user: Pick<User, 'id' | 'role' | 'ownerId'>,
): string {
  if (user.role === 'owner') return user.id;
  return user.ownerId ?? user.id;
}

export function isOwner(user: { role: UserRole }): boolean {
  return user.role === 'owner';
}