import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { ForbiddenError, UnauthorizedError } from '@core/error.classes';
import type { NextFunction, Request, Response } from 'express';

/**
 * Middleware to ensure user's email is verified
 * Use this to protect routes that require email verification
 * 
 * @example
 * router.post('/vendors/apply', 
 *   authenticate, 
 *   requireEmailVerified, 
 *   vendorController.apply
 * );
 */
export const requireEmailVerified = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      throw new UnauthorizedError(
        i18n.__('auth.user_not_authenticated'),
        'auth.user_not_authenticated'
      );
    }

    // Fetch user with email verification status
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { 
        emailVerified: true,
        email: true 
      }
    });

    if (!user) {
      throw new UnauthorizedError(
        i18n.__('auth.user_not_found'),
        'auth.user_not_found'
      );
    }

    if (!user.emailVerified) {
      throw new ForbiddenError(
        i18n.__('errors.email_verification_required'),
        'errors.email_verification_required'
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to check if email is verified (non-blocking)
 * Adds emailVerified status to req.user but doesn't block
 * 
 * @example
 * router.get('/dashboard', 
 *   authenticate, 
 *   checkEmailVerified, 
 *   dashboardController.index
 * );
 * // In controller: if (!req.user.emailVerified) { show banner }
 */
export const checkEmailVerified = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      return next();
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { emailVerified: true }
    });

    if (user) {
      // Add verification status to req.user
      (req.user as any).emailVerified = user.emailVerified;
    }

    next();
  } catch (error) {
    // Don't block on errors, just log
    console.error('Error checking email verification:', error);
    next();
  }
};
