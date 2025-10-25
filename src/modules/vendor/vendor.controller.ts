import { BaseController } from '@core/base.controller';
import { errorResponse, successResponse } from '@core/response.util';
import type { NextFunction, Request, Response } from 'express';
import { VendorService } from './vendor.service';
import type {
    ApplyVendorInput,
    CreateVendorAddressInput,
    CreateVendorReviewInput,
    InviteTeamMemberInput,
    ListVendorsQuery,
    RespondToReviewInput,
    UpdateCommissionRateInput,
    UpdateTeamMemberInput,
    UpdateVendorAddressInput,
    UpdateVendorProfileInput,
    UpdateVendorStatusInput,
} from './vendor.validation';

export class VendorController extends BaseController<any> {
  private vendorService: VendorService;

  constructor() {
    const vendorService = new VendorService();
    super(vendorService);
    this.vendorService = vendorService;
  }

  // ================================================================
  // VENDOR APPLICATION & PROFILE
  // ================================================================

  /**
   * Apply to become a vendor
   */
  applyForVendor = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const data: ApplyVendorInput = req.body;
      const vendor = await this.vendorService.applyForVendor(req.user.id, data);

      successResponse(
        res,
        'Vendor application submitted successfully. We will review your application and notify you.',
        vendor,
        201,
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get my vendor account
   */
  getMyVendorAccount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const vendor = await this.vendorService.getMyVendorAccount(req.user.id);
      successResponse(res, 'Vendor account retrieved successfully', vendor);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get vendor by ID
   */
  getVendorById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId } = req.params;
      const vendor = await this.vendorService.getVendorById(vendorId);
      successResponse(res, 'Vendor retrieved successfully', vendor);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get vendor by slug (public)
   */
  getVendorBySlug = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { slug } = req.params;
      const vendor = await this.vendorService.getVendorBySlug(slug);
      successResponse(res, 'Vendor retrieved successfully', vendor);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List all vendors (with filters)
   */
  listVendors = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = req.query as unknown as ListVendorsQuery;
      const result = await this.vendorService.listVendors(query);
      successResponse(res, 'Vendors retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update vendor profile
   */
  updateVendorProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId } = req.params;
      const data: UpdateVendorProfileInput = req.body;

      const vendor = await this.vendorService.updateVendorProfile(vendorId, req.user.id, data);
      successResponse(res, 'Vendor profile updated successfully', vendor);
    } catch (error) {
      next(error);
    }
  };

  // ================================================================
  // ADMIN OPERATIONS
  // ================================================================

  /**
   * Update vendor status (Admin only)
   */
  updateVendorStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId } = req.params;
      const data: UpdateVendorStatusInput = req.body;

      const vendor = await this.vendorService.updateVendorStatus(vendorId, data);
      successResponse(res, 'Vendor status updated successfully', vendor);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update commission rate (Admin only)
   */
  updateCommissionRate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId } = req.params;
      const data: UpdateCommissionRateInput = req.body;

      const vendor = await this.vendorService.updateCommissionRate(vendorId, data);
      successResponse(res, 'Commission rate updated successfully', vendor);
    } catch (error) {
      next(error);
    }
  };

  // ================================================================
  // TEAM MANAGEMENT
  // ================================================================

  /**
   * Invite team member
   */
  inviteTeamMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId } = req.params;
      const data: InviteTeamMemberInput = req.body;

      const member = await this.vendorService.inviteTeamMember(vendorId, req.user.id, data);
      successResponse(res, 'Team member invited successfully', member, 201);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update team member
   */
  updateTeamMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId, memberId } = req.params;
      const data: UpdateTeamMemberInput = req.body;

      const member = await this.vendorService.updateTeamMember(
        vendorId,
        memberId,
        req.user.id,
        data,
      );
      successResponse(res, 'Team member updated successfully', member);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Remove team member
   */
  removeTeamMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId, memberId } = req.params;
      const result = await this.vendorService.removeTeamMember(vendorId, memberId, req.user.id);
      successResponse(res, result.message);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List team members
   */
  listTeamMembers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId } = req.params;
      const members = await this.vendorService.listTeamMembers(vendorId);
      successResponse(res, 'Team members retrieved successfully', members);
    } catch (error) {
      next(error);
    }
  };

  // ================================================================
  // ADDRESS MANAGEMENT
  // ================================================================

  /**
   * Create vendor address
   */
  createVendorAddress = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId } = req.params;
      const data: CreateVendorAddressInput = req.body;

      const address = await this.vendorService.createVendorAddress(vendorId, req.user.id, data);
      successResponse(res, 'Address created successfully', address, 201);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update vendor address
   */
  updateVendorAddress = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId, addressId } = req.params;
      const data: UpdateVendorAddressInput = req.body;

      const address = await this.vendorService.updateVendorAddress(
        vendorId,
        addressId,
        req.user.id,
        data,
      );
      successResponse(res, 'Address updated successfully', address);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete vendor address
   */
  deleteVendorAddress = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId, addressId } = req.params;
      const result = await this.vendorService.deleteVendorAddress(vendorId, addressId, req.user.id);
      successResponse(res, result.message);
    } catch (error) {
      next(error);
    }
  };

  // ================================================================
  // VENDOR REVIEWS
  // ================================================================

  /**
   * Create vendor review
   */
  createVendorReview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId } = req.params;
      const data: CreateVendorReviewInput = req.body;

      const review = await this.vendorService.createVendorReview(vendorId, req.user.id, data);
      successResponse(res, 'Review submitted successfully', review, 201);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Respond to review (vendor only)
   */
  respondToReview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return errorResponse(res, 'User not authenticated', 401);
      }

      const { vendorId, reviewId } = req.params;
      const data: RespondToReviewInput = req.body;

      const review = await this.vendorService.respondToReview(reviewId, vendorId, data);
      successResponse(res, 'Response added successfully', review);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List vendor reviews
   */
  listVendorReviews = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await this.vendorService.listVendorReviews(vendorId, page, limit);
      successResponse(res, 'Reviews retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  };
}
