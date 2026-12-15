import { ForbiddenException } from '@nestjs/common';
import { Role } from 'src/user/dto/role.enum';

/**
 * Resolves which user's data a request is allowed to read.
 * - No target (or <= 0) / same id as the caller -> the caller himself.
 * - Another user's id -> only allowed for admins (prevents IDOR).
 *
 * `currentUser` is `request.user`, populated by JwtAuthGuard with the role read from DB.
 */
export function resolveTargetUserId(currentUser: { sub: number, role?: Role } | undefined, requestedUserId: number | null | undefined): number {
    const callerId: number = Number(currentUser?.sub);
    const targetId: number = Number(requestedUserId);

    if (!Number.isInteger(targetId) || targetId <= 0 || targetId === callerId) {
        return callerId;
    }

    if (currentUser?.role !== Role.ADMIN) {
        throw new ForbiddenException();
    }

    return targetId;
}
