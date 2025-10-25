import { ProductStatus, ProductType } from '@prisma/client';
import { z } from 'zod';

// ================================================================
// PRODUCT SCHEMAS
// ================================================================

export const createProductSchema = z.object({
  // Basic Information
  name: z.string().min(3, 'Product name must be at least 3 characters').max(200),
  description: z.string().min(50, 'Description must be at least 50 characters').max(10000),
  shortDescription: z.string().max(500).optional(),
  brand: z.string().max(100).optional(),
  
  // SEO Fields
  metaTitle: z.string().max(60).optional(),
  metaDescription: z.string().max(160).optional(),
  keywords: z.array(z.string()).optional(),
  canonicalUrl: z.string().url().optional().or(z.literal('')),
  
  // Classification
  categoryId: z.string().uuid('Invalid category ID'),
  type: z.nativeEnum(ProductType).default(ProductType.PHYSICAL),
  
  // Pricing
  basePrice: z.number().positive('Base price must be positive'),
  salePrice: z.number().positive().optional(),
  taxRate: z.number().min(0).max(100).default(0),
  
  // Inventory (for simple products without variants)
  sku: z.string().min(3).max(50).optional(),
  stockQuantity: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  
  // Media
  featuredImageId: z.string().uuid().optional(),
  videoUrl: z.string().url().optional().or(z.literal('')),
  
  // Digital Product
  downloadUrl: z.string().url().optional().or(z.literal('')),
  downloadLimit: z.number().int().positive().optional(),
  
  // Additional
  weight: z.number().positive().optional(),
  dimensions: z.object({
    length: z.number().positive(),
    width: z.number().positive(),
    height: z.number().positive(),
    unit: z.enum(['cm', 'in', 'm']).default('cm'),
  }).optional(),
  
  status: z.nativeEnum(ProductStatus).default(ProductStatus.DRAFT),
});

export const updateProductSchema = createProductSchema.partial();

// ================================================================
// PRODUCT VARIANT SCHEMAS
// ================================================================

export const createProductVariantSchema = z.object({
  name: z.string().min(2).max(100),
  sku: z.string().min(3).max(50),
  price: z.number().positive(),
  salePrice: z.number().positive().optional(),
  stockQuantity: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0).optional(),
  imageId: z.string().uuid().optional(),
  attributes: z.record(z.string(), z.string()), // e.g., { "color": "Red", "size": "XL" }
  weight: z.number().positive().optional(),
  isDefault: z.boolean().default(false),
});

export const updateProductVariantSchema = createProductVariantSchema.partial();

// ================================================================
// PRODUCT IMAGE SCHEMAS
// ================================================================

export const addProductImageSchema = z.object({
  imageId: z.string().uuid(),
  altText: z.string().max(200).optional(),
  caption: z.string().max(500).optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const updateProductImageSchema = z.object({
  altText: z.string().max(200).optional(),
  caption: z.string().max(500).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

// ================================================================
// BULK PRICING SCHEMAS
// ================================================================

export const createBulkPricingSchema = z.object({
  minQuantity: z.number().int().positive(),
  maxQuantity: z.number().int().positive().optional(),
  price: z.number().positive(),
  discountPercentage: z.number().min(0).max(100).optional(),
});

// ================================================================
// PRODUCT CATEGORY SCHEMAS
// ================================================================

export const createCategorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters').max(100),
  slug: z.string().min(2).max(100).optional(), // Auto-generated if not provided
  description: z.string().max(1000).optional(),
  parentId: z.string().uuid().optional(), // For hierarchical categories
  imageId: z.string().uuid().optional(),
  metaTitle: z.string().max(60).optional(),
  metaDescription: z.string().max(160).optional(),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = createCategorySchema.partial();

// ================================================================
// SEARCH & FILTER SCHEMAS
// ================================================================

export const searchProductsSchema = z.object({
  // Search
  q: z.string().optional(), // Search query
  
  // Pagination
  page: z.string().transform(Number).pipe(z.number().int().min(1)).default('1'),
  limit: z.string().transform(Number).pipe(z.number().int().min(1).max(100)).default('20'),
  
  // Filters
  categoryId: z.string().uuid().optional(),
  vendorId: z.string().uuid().optional(),
  brand: z.string().optional(),
  minPrice: z.string().transform(Number).pipe(z.number().min(0)).optional(),
  maxPrice: z.string().transform(Number).pipe(z.number().min(0)).optional(),
  status: z.nativeEnum(ProductStatus).optional(),
  type: z.nativeEnum(ProductType).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  onSale: z.enum(['true', 'false']).optional(),
  rating: z.string().transform(Number).pipe(z.number().min(0).max(5)).optional(),
  
  // Attributes (dynamic filters)
  attributes: z.record(z.string(), z.string()).optional(),
  
  // Sorting
  sortBy: z.enum([
    'createdAt',
    'name',
    'price',
    'popularity', // based on views/sales
    'rating',
    'newest',
  ]).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ================================================================
// BULK IMPORT SCHEMA
// ================================================================

export const bulkImportProductSchema = z.object({
  products: z.array(createProductSchema),
  skipDuplicates: z.boolean().default(true),
  validateOnly: z.boolean().default(false), // Dry run
});

// ================================================================
// TYPE EXPORTS
// ================================================================

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateProductVariantInput = z.infer<typeof createProductVariantSchema>;
export type UpdateProductVariantInput = z.infer<typeof updateProductVariantSchema>;
export type AddProductImageInput = z.infer<typeof addProductImageSchema>;
export type UpdateProductImageInput = z.infer<typeof updateProductImageSchema>;
export type CreateBulkPricingInput = z.infer<typeof createBulkPricingSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type SearchProductsQuery = z.infer<typeof searchProductsSchema>;
export type BulkImportProductInput = z.infer<typeof bulkImportProductSchema>;
