import { authenticate, authorizeRoles } from '@middlewares/auth.middleware';
import { requireEmailVerified } from '@middlewares/email-verified.middleware';
import { globalRateLimiter } from '@middlewares/rate-limit.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Role } from '@prisma/client';
import { Router } from 'express';
import { VendorController } from './vendor.controller';
import {
    applyVendorSchema,
    createVendorAddressSchema,
    createVendorReviewSchema,
    inviteTeamMemberSchema,
    listVendorsQuerySchema,
    respondToReviewSchema,
    updateCommissionRateSchema,
    updateTeamMemberSchema,
    updateVendorAddressSchema,
    updateVendorProfileSchema,
    updateVendorStatusSchema,
} from './vendor.validation';

export class VendorRoutes {
  public router: Router;
  private vendorController: VendorController;

  constructor() {
    this.router = Router();
    this.vendorController = new VendorController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Apply global rate limiter
    this.router.use(globalRateLimiter);

    // ================================================================
    // PUBLIC ROUTES
    // ================================================================

    // List vendors (public with filters)
    this.router.get(
      '/',
      validate(listVendorsQuerySchema, 'query'),
      this.vendorController.listVendors,
    );

    // Get vendor by slug (public)
    this.router.get('/slug/:slug', this.vendorController.getVendorBySlug);

    // Get vendor by ID
    this.router.get('/:vendorId', this.vendorController.getVendorById);

    // ================================================================
    // VENDOR APPLICATION (Authenticated + Email Verified)
    // ================================================================

    this.router.post(
      '/apply',
      authenticate,
      requireEmailVerified,
      validate(applyVendorSchema, 'body'),
      this.vendorController.applyForVendor,
    );

    // ================================================================
    // VENDOR DASHBOARD (Authenticated)
    // ================================================================

    // Get my vendor account
    this.router.get('/me/account', authenticate, this.vendorController.getMyVendorAccount);

    // Update vendor profile
    this.router.patch(
      '/:vendorId/profile',
      authenticate,
      validate(updateVendorProfileSchema, 'body'),
      this.vendorController.updateVendorProfile,
    );

    // ================================================================
    // TEAM MANAGEMENT (Vendor Owner Only)
    // ================================================================

    // Invite team member
    this.router.post(
      '/:vendorId/team/invite',
      authenticate,
      validate(inviteTeamMemberSchema, 'body'),
      this.vendorController.inviteTeamMember,
    );

    // List team members
    this.router.get('/:vendorId/team', authenticate, this.vendorController.listTeamMembers);

    // Update team member
    this.router.patch(
      '/:vendorId/team/:memberId',
      authenticate,
      validate(updateTeamMemberSchema, 'body'),
      this.vendorController.updateTeamMember,
    );

    // Remove team member
    this.router.delete(
      '/:vendorId/team/:memberId',
      authenticate,
      this.vendorController.removeTeamMember,
    );

    // ================================================================
    // ADDRESS MANAGEMENT
    // ================================================================

    // Create address
    this.router.post(
      '/:vendorId/addresses',
      authenticate,
      validate(createVendorAddressSchema, 'body'),
      this.vendorController.createVendorAddress,
    );

    // Update address
    this.router.patch(
      '/:vendorId/addresses/:addressId',
      authenticate,
      validate(updateVendorAddressSchema, 'body'),
      this.vendorController.updateVendorAddress,
    );

    // Delete address
    this.router.delete(
      '/:vendorId/addresses/:addressId',
      authenticate,
      this.vendorController.deleteVendorAddress,
    );

    // ================================================================
    // VENDOR REVIEWS
    // ================================================================

    // List reviews (public)
    this.router.get('/:vendorId/reviews', this.vendorController.listVendorReviews);

    // Create review (authenticated)
    this.router.post(
      '/:vendorId/reviews',
      authenticate,
      validate(createVendorReviewSchema, 'body'),
      this.vendorController.createVendorReview,
    );

    // Respond to review (vendor only)
    this.router.post(
      '/:vendorId/reviews/:reviewId/respond',
      authenticate,
      validate(respondToReviewSchema, 'body'),
      this.vendorController.respondToReview,
    );

    // ================================================================
    // ADMIN ROUTES (Admin/Owner Only)
    // ================================================================

    // Update vendor status
    this.router.patch(
      '/:vendorId/status',
      authenticate,
      authorizeRoles([Role.ADMIN, Role.OWNER]),
      validate(updateVendorStatusSchema, 'body'),
      this.vendorController.updateVendorStatus,
    );

    // Update commission rate
    this.router.patch(
      '/:vendorId/commission',
      authenticate,
      authorizeRoles([Role.ADMIN, Role.OWNER]),
      validate(updateCommissionRateSchema, 'body'),
      this.vendorController.updateCommissionRate,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
