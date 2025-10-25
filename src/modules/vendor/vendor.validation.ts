import { VendorRole, VendorStatus } from '@prisma/client';
import { z } from 'zod';

// ================================================================
// VENDOR APPLICATION SCHEMAS
// ================================================================

export const applyVendorSchema = z.object({
  businessName: z
    .string()
    .min(3, 'Business name must be at least 3 characters')
    .max(100, 'Business name must be at most 100 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits').optional(),
  website: z.string().url('Invalid website URL').optional().or(z.literal('')),
  description: z
    .string()
    .min(50, 'Description must be at least 50 characters')
    .max(2000, 'Description must be at most 2000 characters')
    .optional(),
  taxId: z.string().optional(),
  businessLicense: z.string().optional(),
  addressLine1: z.string().min(5, 'Address is required'),
  addressLine2: z.string().optional(),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  country: z.string().min(2, 'Country is required'),
  postalCode: z.string().min(3, 'Postal code is required'),
});

// ================================================================
// VENDOR UPDATE SCHEMAS
// ================================================================

export const updateVendorProfileSchema = z.object({
  businessName: z.string().min(3).max(100).optional(),
  description: z.string().min(50).max(2000).optional(),
  email: z.string().email().optional(),
  phone: z.string().min(10).optional(),
  website: z.string().url().optional().or(z.literal('')),
  returnPolicy: z.string().max(5000).optional(),
  shippingPolicy: z.string().max(5000).optional(),
  termsOfService: z.string().max(5000).optional(),
  businessHours: z.record(z.any()).optional(),
  timezone: z.string().optional(),
  stripeAccountId: z.string().optional(),
  paypalEmail: z.string().email().optional(),
});

// ================================================================
// ADMIN SCHEMAS
// ================================================================

export const updateVendorStatusSchema = z.object({
  status: z.nativeEnum(VendorStatus),
  reason: z.string().min(10).max(1000).optional(),
});

export const updateCommissionRateSchema = z.object({
  commissionRate: z.number().min(0).max(100),
});

// ================================================================
// TEAM MANAGEMENT SCHEMAS
// ================================================================

export const inviteTeamMemberSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.nativeEnum(VendorRole),
  permissions: z.record(z.boolean()).optional(),
});

export const updateTeamMemberSchema = z.object({
  role: z.nativeEnum(VendorRole).optional(),
  permissions: z.record(z.boolean()).optional(),
});

// ================================================================
// VENDOR ADDRESS SCHEMAS
// ================================================================

export const createVendorAddressSchema = z.object({
  addressLine1: z.string().min(5, 'Address line 1 is required'),
  addressLine2: z.string().optional(),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  country: z.string().min(2, 'Country is required'),
  postalCode: z.string().min(3, 'Postal code is required'),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().default(false),
});

export const updateVendorAddressSchema = createVendorAddressSchema.partial();

// ================================================================
// VENDOR REVIEW SCHEMAS
// ================================================================

export const createVendorReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  productQuality: z.number().int().min(1).max(5).optional(),
  shippingSpeed: z.number().int().min(1).max(5).optional(),
  customerService: z.number().int().min(1).max(5).optional(),
  comment: z.string().min(10).max(2000).optional(),
  orderId: z.string().uuid().optional(),
});

export const respondToReviewSchema = z.object({
  response: z.string().min(10).max(1000),
});

// ================================================================
// QUERY SCHEMAS
// ================================================================

export const listVendorsQuerySchema = z.object({
  page: z.string().transform(Number).pipe(z.number().int().min(1)).default('1'),
  limit: z.string().transform(Number).pipe(z.number().int().min(1).max(100)).default('10'),
  status: z.nativeEnum(VendorStatus).optional(),
  search: z.string().optional(),
  sortBy: z.enum(['createdAt', 'businessName', 'rating', 'totalSales']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ================================================================
// TYPE EXPORTS
// ================================================================

export type ApplyVendorInput = z.infer<typeof applyVendorSchema>;
export type UpdateVendorProfileInput = z.infer<typeof updateVendorProfileSchema>;
export type UpdateVendorStatusInput = z.infer<typeof updateVendorStatusSchema>;
export type UpdateCommissionRateInput = z.infer<typeof updateCommissionRateSchema>;
export type InviteTeamMemberInput = z.infer<typeof inviteTeamMemberSchema>;
export type UpdateTeamMemberInput = z.infer<typeof updateTeamMemberSchema>;
export type CreateVendorAddressInput = z.infer<typeof createVendorAddressSchema>;
export type UpdateVendorAddressInput = z.infer<typeof updateVendorAddressSchema>;
export type CreateVendorReviewInput = z.infer<typeof createVendorReviewSchema>;
export type RespondToReviewInput = z.infer<typeof respondToReviewSchema>;
export type ListVendorsQuery = z.infer<typeof listVendorsQuerySchema>;
