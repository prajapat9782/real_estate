import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { AuthUser, IS_PUBLIC_KEY, ROLES_KEY } from './decorators';
import { Role } from './enums';

/**
 * Global guard. Every route needs a valid access token unless marked @Public().
 * On public routes a token is optional: if valid, req.user is set; if missing or bad, req.user is null.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  private isPublic(ctx: ExecutionContext): boolean {
    return !!this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (!this.isPublic(ctx)) {
      return (await super.canActivate(ctx)) as boolean;
    }
    const req = ctx.switchToHttp().getRequest();
    if (!req.headers.authorization) return true;
    try {
      await super.canActivate(ctx);
    } catch {
      req.user = null;
    }
    return true;
  }
}

/** Global guard. Checks @Roles(...) metadata. Admin passes every role check. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user) throw new ForbiddenException('Login required');
    if (user.roles.includes(Role.ADMIN)) return true;
    if (required.some((r) => user.roles.includes(r))) return true;
    throw new ForbiddenException('You do not have permission for this action');
  }
}
