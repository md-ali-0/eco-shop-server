import { BaseService } from '@core/base.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '@core/error.classes';

import prisma from '@config/db';
import { ProductStatus, Role } from '@prisma/client';
import { generateSlug } from '@utils/slug.util';
import type {
    AddProductImageInput,
    CreateCategoryInput,
    CreateProductInput,
    CreateProductVariantInput,
    SearchProductsQuery,
    UpdateCategoryInput,
    UpdateProductImageInput,
    UpdateProductInput,
    UpdateProductVariantInput
} from './product.validation';

export class ProductService extends BaseService<any> {
  constructor() {
    super(prisma.product);
  }

  // ================================================================
  // PRODUCT CRUD OPERATIONS
  // ================================================================

  /**
   * Create a new product (Vendor or Admin)
   */
  async createProduct(userId: string, vendorId: string, data: CreateProductInput) {
    // Verify vendor ownership
    await this.verifyVendorAccess(userId, vendorId);

    // Generate unique slug
    const slug = await this.generateUniqueSlug(data.name);

    // Check for duplicate (same name + vendor)
    const duplicate = await this.checkDuplicate(data.name, vendorId);
    if (duplicate) {
      throw new BadRequestError(
        'A product with this name already exists in your shop',
        'product.duplicate_name',
      );
    }

    // Create product
    const product = await prisma.product.create({
      data: {
        ...data,
        slug,
        vendorId,
        // Auto-set status based on type
        status: data.status || ProductStatus.DRAFT,
      },
      include: {
        category: true,
        vendor: {
          select: {
            id: true,
            businessName: true,
            slug: true,
          },
        },
        featuredImage: true,
      },
    });

    return product;
  }

  /**
   * Get product by ID (with full details)
   */
  async getProductById(productId: string, includeInactive: boolean = false) {
    const where: any = { id: productId };
    
    if (!includeInactive) {
      where.status = ProductStatus.ACTIVE;
    }

    const product = await prisma.product.findUnique({
      where,
      include: {
        category: true,
        vendor: {
          select: {
            id: true,
            businessName: true,
            slug: true,
            rating: true,
            logo: true,
          },
        },
        featuredImage: true,
        variants: {
          include: {
            image: true,
          },
          orderBy: { isDefault: 'desc' },
        },
        images: {
          include: {
            image: true,
          },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            reviews: true,
            questions: true,
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found', 'product.not_found');
    }

    // Increment view count
    await prisma.product.update({
      where: { id: productId },
      data: { views: { increment: 1 } },
    });

    return product;
  }

  /**
   * Get product by slug (public)
   */
  async getProductBySlug(slug: string) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        vendor: {
          select: {
            id: true,
            businessName: true,
            slug: true,
            rating: true,
            logo: true,
          },
        },
        featuredImage: true,
        variants: {
          include: {
            image: true,
          },
          orderBy: { isDefault: 'desc' },
        },
        images: {
          include: {
            image: true,
          },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            reviews: true,
            questions: true,
          },
        },
      },
    });

    if (!product || product.status !== ProductStatus.ACTIVE) {
      throw new NotFoundError('Product not found', 'product.not_found');
    }

    // Increment view count
    await prisma.product.update({
      where: { id: product.id },
      data: { views: { increment: 1 } },
    });

    return product;
  }

  /**
   * Update product (Vendor owner or Admin)
   */
  async updateProduct(
    productId: string,
    userId: string,
    userRole: Role,
    data: UpdateProductInput,
  ) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { vendor: true },
    });

    if (!product) {
      throw new NotFoundError('Product not found', 'product.not_found');
    }

    // Check permissions
    const isAdmin = userRole === Role.ADMIN || userRole === Role.OWNER;
    const isVendorOwner = product.vendor.userId === userId;

    if (!isAdmin && !isVendorOwner) {
      throw new ForbiddenError(
        'You do not have permission to update this product',
        'product.no_permission',
      );
    }

    // Update slug if name changed
    let slug = product.slug;
    if (data.name && data.name !== product.name) {
      slug = await this.generateUniqueSlug(data.name, productId);
    }

    return await prisma.product.update({
      where: { id: productId },
      data: {
        ...data,
        slug,
      },
      include: {
        category: true,
        vendor: {
          select: {
            id: true,
            businessName: true,
          },
        },
        featuredImage: true,
      },
    });
  }

  /**
   * Delete product (soft delete)
   */
  async deleteProduct(productId: string, userId: string, userRole: Role) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { vendor: true },
    });

    if (!product) {
      throw new NotFoundError('Product not found', 'product.not_found');
    }

    // Check permissions
    const isAdmin = userRole === Role.ADMIN || userRole === Role.OWNER;
    const isVendorOwner = product.vendor.userId === userId;

    if (!isAdmin && !isVendorOwner) {
      throw new ForbiddenError(
        'You do not have permission to delete this product',
        'product.no_permission',
      );
    }

    await prisma.product.update({
      where: { id: productId },
      data: {
        deletedAt: new Date(),
        status: ProductStatus.DISCONTINUED,
      },
    });

    return { message: 'Product deleted successfully' };
  }

  /**
   * Search products with advanced filters
   */
  async searchProducts(query: SearchProductsQuery) {
    const {
      q,
      page,
      limit,
      categoryId,
      vendorId,
      brand,
      minPrice,
      maxPrice,
      status,
      type,
      inStock,
      onSale,
      rating,
      sortBy,
      sortOrder,
    } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      deletedAt: null,
    };

    // Search query (full-text search simulation)
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
        { keywords: { hasSome: q.split(' ') } },
      ];
    }

    // Filters
    if (categoryId) where.categoryId = categoryId;
    if (vendorId) where.vendorId = vendorId;
    if (brand) where.brand = { contains: brand, mode: 'insensitive' };
    if (status) where.status = status;
    if (type) where.type = type;

    // Price range
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.basePrice = {};
      if (minPrice !== undefined) where.basePrice.gte = minPrice;
      if (maxPrice !== undefined) where.basePrice.lte = maxPrice;
    }

    // In stock filter
    if (inStock === 'true') {
      where.variants = {
        some: {
          stockQuantity: { gt: 0 },
        },
      };
    }

    // On sale filter
    if (onSale === 'true') {
      where.salePrice = { not: null };
    }

    // Rating filter
    if (rating) {
      where.averageRating = { gte: rating };
    }

    // Sorting
    const orderBy: any = {};
    if (sortBy === 'price') {
      orderBy.basePrice = sortOrder;
    } else if (sortBy === 'popularity') {
      orderBy.views = 'desc';
    } else if (sortBy === 'rating') {
      orderBy.averageRating = 'desc';
    } else if (sortBy === 'newest') {
      orderBy.createdAt = 'desc';
    } else {
      orderBy[sortBy] = sortOrder;
    }

    // Execute query
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          vendor: {
            select: {
              id: true,
              businessName: true,
              slug: true,
              rating: true,
            },
          },
          featuredImage: true,
          _count: {
            select: {
              reviews: true,
            },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page < Math.ceil(total / limit),
        hasPrevPage: page > 1,
      },
    };
  }

  // ================================================================
  // PRODUCT VARIANTS
  // ================================================================

  /**
   * Add product variant
   */
  async addProductVariant(
    productId: string,
    userId: string,
    data: CreateProductVariantInput,
  ) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { vendor: true },
    });

    if (!product) {
      throw new NotFoundError('Product not found', 'product.not_found');
    }

    await this.verifyVendorAccess(userId, product.vendorId);

    // Check SKU uniqueness
    const existingSku = await prisma.productVariant.findUnique({
      where: { sku: data.sku },
    });

    if (existingSku) {
      throw new BadRequestError('SKU already exists', 'product.duplicate_sku');
    }

    // If this is default, unset other defaults
    if (data.isDefault) {
      await prisma.productVariant.updateMany({
        where: { productId },
        data: { isDefault: false },
      });
    }

    return await prisma.productVariant.create({
      data: {
        ...data,
        productId,
      },
      include: {
        image: true,
      },
    });
  }

  /**
   * Update product variant
   */
  async updateProductVariant(
    variantId: string,
    userId: string,
    data: UpdateProductVariantInput,
  ) {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        product: {
          include: { vendor: true },
        },
      },
    });

    if (!variant) {
      throw new NotFoundError('Product variant not found', 'product.variant_not_found');
    }

    await this.verifyVendorAccess(userId, variant.product.vendorId);

    // Check SKU uniqueness if changing
    if (data.sku && data.sku !== variant.sku) {
      const existingSku = await prisma.productVariant.findUnique({
        where: { sku: data.sku },
      });

      if (existingSku) {
        throw new BadRequestError('SKU already exists', 'product.duplicate_sku');
      }
    }

    // If setting as default, unset others
    if (data.isDefault) {
      await prisma.productVariant.updateMany({
        where: { productId: variant.productId, id: { not: variantId } },
        data: { isDefault: false },
      });
    }

    return await prisma.productVariant.update({
      where: { id: variantId },
      data,
      include: {
        image: true,
      },
    });
  }

  /**
   * Delete product variant
   */
  async deleteProductVariant(variantId: string, userId: string) {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        product: {
          include: { vendor: true },
        },
      },
    });

    if (!variant) {
      throw new NotFoundError('Product variant not found', 'product.variant_not_found');
    }

    await this.verifyVendorAccess(userId, variant.product.vendorId);

    await prisma.productVariant.delete({
      where: { id: variantId },
    });

    return { message: 'Product variant deleted successfully' };
  }

  // ================================================================
  // PRODUCT IMAGES
  // ================================================================

  /**
   * Add product image to gallery
   */
  async addProductImage(productId: string, userId: string, data: AddProductImageInput) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { vendor: true },
    });

    if (!product) {
      throw new NotFoundError('Product not found', 'product.not_found');
    }

    await this.verifyVendorAccess(userId, product.vendorId);

    return await prisma.productImage.create({
      data: {
        ...data,
        productId,
      },
      include: {
        image: true,
      },
    });
  }

  /**
   * Update product image
   */
  async updateProductImage(imageId: string, userId: string, data: UpdateProductImageInput) {
    const productImage = await prisma.productImage.findUnique({
      where: { id: imageId },
      include: {
        product: {
          include: { vendor: true },
        },
      },
    });

    if (!productImage) {
      throw new NotFoundError('Product image not found', 'product.image_not_found');
    }

    await this.verifyVendorAccess(userId, productImage.product.vendorId);

    return await prisma.productImage.update({
      where: { id: imageId },
      data,
      include: {
        image: true,
      },
    });
  }

  /**
   * Delete product image
   */
  async deleteProductImage(imageId: string, userId: string) {
    const productImage = await prisma.productImage.findUnique({
      where: { id: imageId },
      include: {
        product: {
          include: { vendor: true },
        },
      },
    });

    if (!productImage) {
      throw new NotFoundError('Product image not found', 'product.image_not_found');
    }

    await this.verifyVendorAccess(userId, productImage.product.vendorId);

    await prisma.productImage.delete({
      where: { id: imageId },
    });

    return { message: 'Product image deleted successfully' };
  }

  // ================================================================
  // CATEGORY MANAGEMENT
  // ================================================================

  /**
   * Create category (Admin only)
   */
  async createCategory(data: CreateCategoryInput) {
    // Generate slug if not provided
    const slug = data.slug || (await this.generateCategorySlug(data.name));

    // Check slug uniqueness
    const existing = await prisma.productCategory.findUnique({
      where: { slug },
    });

    if (existing) {
      throw new BadRequestError('Category slug already exists', 'category.duplicate_slug');
    }

    // Validate parent category if provided
    if (data.parentId) {
      const parent = await prisma.productCategory.findUnique({
        where: { id: data.parentId },
        include: {
          parent: {
            include: {
              parent: true,
            },
          },
        },
      });

      if (!parent) {
        throw new NotFoundError('Parent category not found', 'category.parent_not_found');
      }

      // Max 3 levels deep
      if (parent.parent?.parent) {
        throw new BadRequestError(
          'Categories can only be 3 levels deep',
          'category.max_depth_exceeded',
        );
      }
    }

    return await prisma.productCategory.create({
      data: {
        ...data,
        slug,
      },
      include: {
        parent: true,
        image: true,
        _count: {
          select: {
            products: true,
            children: true,
          },
        },
      },
    });
  }

  /**
   * Get category tree (hierarchical)
   */
  async getCategoryTree() {
    const categories = await prisma.productCategory.findMany({
      where: {
        parentId: null,
        isActive: true,
      },
      include: {
        image: true,
        children: {
          where: { isActive: true },
          include: {
            image: true,
            children: {
              where: { isActive: true },
              include: {
                image: true,
                _count: {
                  select: { products: true },
                },
              },
            },
            _count: {
              select: { products: true },
            },
          },
        },
        _count: {
          select: { products: true },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return categories;
  }

  /**
   * Update category
   */
  async updateCategory(categoryId: string, data: UpdateCategoryInput) {
    const category = await prisma.productCategory.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      throw new NotFoundError('Category not found', 'category.not_found');
    }

    // Update slug if name changed
    let slug = category.slug;
    if (data.name && data.name !== category.name) {
      slug = await this.generateCategorySlug(data.name, categoryId);
    }

    return await prisma.productCategory.update({
      where: { id: categoryId },
      data: {
        ...data,
        slug,
      },
      include: {
        parent: true,
        image: true,
        _count: {
          select: {
            products: true,
            children: true,
          },
        },
      },
    });
  }

  /**
   * Delete category
   */
  async deleteCategory(categoryId: string) {
    const category = await prisma.productCategory.findUnique({
      where: { id: categoryId },
      include: {
        _count: {
          select: {
            products: true,
            children: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundError('Category not found', 'category.not_found');
    }

    if (category._count.products > 0) {
      throw new BadRequestError(
        'Cannot delete category with products',
        'category.has_products',
      );
    }

    if (category._count.children > 0) {
      throw new BadRequestError(
        'Cannot delete category with subcategories',
        'category.has_children',
      );
    }

    await prisma.productCategory.delete({
      where: { id: categoryId },
    });

    return { message: 'Category deleted successfully' };
  }

  // ================================================================
  // HELPER METHODS
  // ================================================================

  private async verifyVendorAccess(userId: string, vendorId: string) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new NotFoundError('Vendor not found', 'vendor.not_found');
    }

    if (vendor.userId !== userId) {
      throw new ForbiddenError(
        'You do not have permission to manage this vendor\'s products',
        'product.no_vendor_permission',
      );
    }

    return vendor;
  }

  private async generateUniqueSlug(name: string, excludeId?: string): Promise<string> {
    const baseSlug = generateSlug(name);
    let slug = baseSlug;
    let counter = 1;

    while (true) {
      const existing = await prisma.product.findUnique({
        where: { slug },
      });

      if (!existing || existing.id === excludeId) break;

      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    return slug;
  }

  private async generateCategorySlug(name: string, excludeId?: string): Promise<string> {
    const baseSlug = generateSlug(name);
    let slug = baseSlug;
    let counter = 1;

    while (true) {
      const existing = await prisma.productCategory.findUnique({
        where: { slug },
      });

      if (!existing || existing.id === excludeId) break;

      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    return slug;
  }

  private async checkDuplicate(name: string, vendorId: string): Promise<boolean> {
    const existing = await prisma.product.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        vendorId,
        deletedAt: null,
      },
    });

    return !!existing;
  }
}
