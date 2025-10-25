import { BaseService } from '@core/base.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '@core/error.classes';

import prisma from '@config/db';
import { VendorRole, VendorStatus } from '@prisma/client';
import { generateSlug } from '@utils/slug.util';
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

export class VendorService extends BaseService<any> {
  constructor() {
    super(prisma.vendor);
  }
  // ================================================================
  // VENDOR APPLICATION & MANAGEMENT
  // ================================================================

  /**
   * Apply to become a vendor
   */
  async applyForVendor(userId: string, data: ApplyVendorInput) {
    // Check if user already has a vendor account
    const existingVendor = await prisma.vendor.findUnique({
      where: { userId },
    });

    if (existingVendor) {
      if (existingVendor.status === VendorStatus.PENDING) {
        throw new BadRequestError(
          'You already have a pending vendor application',
          'vendor.application_already_pending',
        );
      }
      if (existingVendor.status === VendorStatus.ACTIVE) {
        throw new BadRequestError('You already have an active vendor account', 'vendor.already_active');
      }
      if (existingVendor.status === VendorStatus.REJECTED) {
        // Allow reapplication after rejection
        // Update existing application
        const vendor = await prisma.vendor.update({
          where: { id: existingVendor.id },
          data: {
            businessName: data.businessName,
            email: data.email,
            phone: data.phone,
            website: data.website,
            description: data.description,
            taxId: data.taxId,
            businessLicense: data.businessLicense,
            status: VendorStatus.PENDING,
            rejectionReason: null,
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        });

        // Update address
        await prisma.vendorAddress.deleteMany({
          where: { vendorId: vendor.id },
        });

        await prisma.vendorAddress.create({
          data: {
            vendorId: vendor.id,
            addressLine1: data.addressLine1,
            addressLine2: data.addressLine2,
            city: data.city,
            state: data.state,
            country: data.country,
            postalCode: data.postalCode,
            isDefault: true,
          },
        });

        return vendor;
      }
    }

    // Generate unique slug
    const baseSlug = generateSlug(data.businessName);
    let slug = baseSlug;
    let counter = 1;

    while (await prisma.vendor.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    // Create vendor application
    const vendor = await prisma.vendor.create({
      data: {
        userId,
        businessName: data.businessName,
        slug,
        email: data.email,
        phone: data.phone,
        website: data.website,
        description: data.description,
        taxId: data.taxId,
        businessLicense: data.businessLicense,
        status: VendorStatus.PENDING,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Create vendor address
    await prisma.vendorAddress.create({
      data: {
        vendorId: vendor.id,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2,
        city: data.city,
        state: data.state,
        country: data.country,
        postalCode: data.postalCode,
        isDefault: true,
      },
    });

    return vendor;
  }

  /**
   * Get vendor by ID
   */
  async getVendorById(vendorId: string) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        logo: true,
        banner: true,
        addresses: true,
        _count: {
          select: {
            products: true,
            orders: true,
            reviews: true,
          },
        },
      },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    return vendor;
  }

  /**
   * Get vendor by slug (public)
   */
  async getVendorBySlug(slug: string) {
    const vendor = await prisma.vendor.findUnique({
      where: { slug },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
        logo: true,
        banner: true,
        addresses: {
          where: { isDefault: true },
        },
        _count: {
          select: {
            products: true,
            orders: true,
            reviews: true,
          },
        },
      },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    // Only show active vendors publicly
    if (vendor.status !== VendorStatus.ACTIVE) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    return vendor;
  }

  /**
   * Get current user's vendor account
   */
  async getMyVendorAccount(userId: string) {
    const vendor = await prisma.vendor.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        logo: true,
        banner: true,
        addresses: true,
        vendorMembers: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        _count: {
          select: {
            products: true,
            orders: true,
            reviews: true,
          },
        },
      },
    });

    if (!vendor) {
      throw new NotFoundError('You do not have a vendor account', 'vendor.not_found');
    }

    return vendor;
  }

  /**
   * List all vendors (with pagination and filters)
   */
  async listVendors(query: ListVendorsQuery) {
    const { page, limit, status, search, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { businessName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [vendors, total] = await Promise.all([
      prisma.vendor.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          logo: true,
          _count: {
            select: {
              products: true,
              orders: true,
            },
          },
        },
      }),
      prisma.vendor.count({ where }),
    ]);

    return {
      vendors,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update vendor profile
   */
  async updateVendorProfile(vendorId: string, userId: string, data: UpdateVendorProfileInput) {
    // Verify ownership or admin access
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: {
        vendorMembers: {
          where: { userId },
        },
      },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    const isOwner = vendor.userId === userId;
    const isAdmin = vendor.vendorMembers.some(
      (member) => member.userId === userId && member.role === VendorRole.ADMIN,
    );

    if (!isOwner && !isAdmin) {
      throw new ForbiddenError(
        'You do not have permission to update this vendor',
        'vendor.no_permission',
      );
    }

    return await prisma.vendor.update({
      where: { id: vendorId },
      data,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        logo: true,
        banner: true,
      },
    });
  }

  // ================================================================
  // ADMIN OPERATIONS
  // ================================================================

  /**
   * Update vendor status (Admin only)
   */
  async updateVendorStatus(vendorId: string, data: UpdateVendorStatusInput) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    const updateData: any = {
      status: data.status,
    };

    // Handle status-specific fields
    if (data.status === VendorStatus.ACTIVE) {
      updateData.verifiedAt = new Date();
      updateData.rejectionReason = null;
      updateData.suspensionReason = null;
    } else if (data.status === VendorStatus.REJECTED) {
      updateData.rejectionReason = data.reason;
    } else if (data.status === VendorStatus.SUSPENDED || data.status === VendorStatus.BANNED) {
      updateData.suspensionReason = data.reason;
    }

    return await prisma.vendor.update({
      where: { id: vendorId },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  /**
   * Update commission rate (Admin only)
   */
  async updateCommissionRate(vendorId: string, data: UpdateCommissionRateInput) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    return await prisma.vendor.update({
      where: { id: vendorId },
      data: {
        commissionRate: data.commissionRate,
      },
    });
  }

  // ================================================================
  // TEAM MANAGEMENT
  // ================================================================

  /**
   * Invite team member
   */
  async inviteTeamMember(vendorId: string, invitedBy: string, data: InviteTeamMemberInput) {
    // Verify vendor exists and user has permission
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    if (vendor.userId !== invitedBy) {
      throw new ForbiddenError(
        'Only the vendor owner can invite team members',
        'vendor.owner_only',
      );
    }

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user) {
      throw new NotFoundError('User not found with this email', 'user.not_found');
    }

    // Check if already a member
    const existingMember = await prisma.vendorMember.findUnique({
      where: {
        vendorId_userId: {
          vendorId,
          userId: user.id,
        },
      },
    });

    if (existingMember) {
      throw new BadRequestError('User is already a team member', 'vendor.already_member');
    }

    // Create team member invitation
    return await prisma.vendorMember.create({
      data: {
        vendorId,
        userId: user.id,
        role: data.role,
        permissions: data.permissions,
        invitedBy,
        acceptedAt: new Date(), // Auto-accept for now
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
    });
  }

  /**
   * Update team member role/permissions
   */
  async updateTeamMember(
    vendorId: string,
    memberId: string,
    userId: string,
    data: UpdateTeamMemberInput,
  ) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    if (vendor.userId !== userId) {
      throw new ForbiddenError('Only the vendor owner can update team members', 'vendor.owner_only');
    }

    const member = await prisma.vendorMember.findUnique({
      where: { id: memberId },
    });

    if (!member || member.vendorId !== vendorId) {
      throw new NotFoundError('Team member not found', 'vendor.member_not_found');
    }

    return await prisma.vendorMember.update({
      where: { id: memberId },
      data,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
    });
  }

  /**
   * Remove team member
   */
  async removeTeamMember(vendorId: string, memberId: string, userId: string) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    if (vendor.userId !== userId) {
      throw new ForbiddenError('Only the vendor owner can remove team members', 'vendor.owner_only');
    }

    const member = await prisma.vendorMember.findUnique({
      where: { id: memberId },
    });

    if (!member || member.vendorId !== vendorId) {
      throw new NotFoundError('Team member not found', 'vendor.member_not_found');
    }

    await prisma.vendorMember.delete({
      where: { id: memberId },
    });

    return { message: 'Team member removed successfully' };
  }

  /**
   * List team members
   */
  async listTeamMembers(vendorId: string) {
    return await prisma.vendorMember.findMany({
      where: { vendorId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ================================================================
  // ADDRESS MANAGEMENT
  // ================================================================

  /**
   * Create vendor address
   */
  async createVendorAddress(vendorId: string, userId: string, data: CreateVendorAddressInput) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    if (vendor.userId !== userId) {
      throw new ForbiddenError(
        'You do not have permission to add addresses',
        'vendor.no_permission',
      );
    }

    // If this is the default address, unset others
    if (data.isDefault) {
      await prisma.vendorAddress.updateMany({
        where: { vendorId },
        data: { isDefault: false },
      });
    }

    return await prisma.vendorAddress.create({
      data: {
        ...data,
        vendorId,
      },
    });
  }

  /**
   * Update vendor address
   */
  async updateVendorAddress(
    vendorId: string,
    addressId: string,
    userId: string,
    data: UpdateVendorAddressInput,
  ) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    if (vendor.userId !== userId) {
      throw new ForbiddenError('You do not have permission to update addresses', 'vendor.no_permission');
    }

    const address = await prisma.vendorAddress.findUnique({
      where: { id: addressId },
    });

    if (!address || address.vendorId !== vendorId) {
      throw new NotFoundError('Address not found', 'vendor.address_not_found');
    }

    // If setting as default, unset others
    if (data.isDefault) {
      await prisma.vendorAddress.updateMany({
        where: { vendorId, id: { not: addressId } },
        data: { isDefault: false },
      });
    }

    return await prisma.vendorAddress.update({
      where: { id: addressId },
      data,
    });
  }

  /**
   * Delete vendor address
   */
  async deleteVendorAddress(vendorId: string, addressId: string, userId: string) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    if (vendor.userId !== userId) {
      throw new ForbiddenError('You do not have permission to delete addresses', 'vendor.no_permission');
    }

    const address = await prisma.vendorAddress.findUnique({
      where: { id: addressId },
    });

    if (!address || address.vendorId !== vendorId) {
      throw new NotFoundError('Address not found', 'vendor.address_not_found');
    }

    await prisma.vendorAddress.delete({
      where: { id: addressId },
    });

    return { message: 'Address deleted successfully' };
  }

  // ================================================================
  // VENDOR REVIEWS
  // ================================================================

  /**
   * Create vendor review
   */
  async createVendorReview(vendorId: string, userId: string, data: CreateVendorReviewInput) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    // Check if user already reviewed this vendor
    const existingReview = await prisma.vendorReview.findFirst({
      where: {
        vendorId,
        userId,
      },
    });

    if (existingReview) {
      throw new BadRequestError(
        'You have already reviewed this vendor',
        'vendor.already_reviewed',
      );
    }

    // Create review
    const review = await prisma.vendorReview.create({
      data: {
        ...data,
        vendorId,
        userId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    });

    // Update vendor rating
    await this.updateVendorRating(vendorId);

    return review;
  }

  /**
   * Respond to review (vendor only)
   */
  async respondToReview(reviewId: string, vendorId: string, data: RespondToReviewInput) {
    const review = await prisma.vendorReview.findUnique({
      where: { id: reviewId },
    });

    if (!review || review.vendorId !== vendorId) {
      throw new NotFoundError('Review not found', 'vendor.review_not_found');
    }

    return await prisma.vendorReview.update({
      where: { id: reviewId },
      data: {
        response: data.response,
        respondedAt: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    });
  }

  /**
   * List vendor reviews
   */
  async listVendorReviews(vendorId: string, page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      prisma.vendorReview.findMany({
        where: { vendorId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
            },
          },
        },
      }),
      prisma.vendorReview.count({ where: { vendorId } }),
    ]);

    return {
      reviews,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update vendor rating (internal method)
   */
  private async updateVendorRating(vendorId: string) {
    const result = await prisma.vendorReview.aggregate({
      where: { vendorId },
      _avg: { rating: true },
      _count: true,
    });

    await prisma.vendor.update({
      where: { id: vendorId },
      data: {
        rating: result._avg.rating || 0,
        ratingCount: result._count,
      },
    });
  }
}
