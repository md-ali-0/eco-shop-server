# Phase 2 & 3 Implementation Plan

## 📊 Current Status Analysis

### ✅ What You Already Have

#### **Phase 2: Authentication & Authorization (70% Complete)**
- ✅ JWT-based authentication (access + refresh tokens)
- ✅ Cookie-based token storage
- ✅ Password hashing with bcrypt
- ✅ Role-based access control (RBAC) middleware
- ✅ Permission-based authorization
- ✅ Google OAuth integration (partial)
- ✅ Password reset (Link + OTP support)
- ✅ Email verification system
- ✅ Audit logging
- ✅ Login notifications
- ✅ Welcome emails

#### **Phase 3: Vendors & Shop Management (0% Complete)**
- ❌ No vendor module exists yet
- ❌ Vendor registration flow not implemented
- ❌ Vendor dashboard not built
- ❌ Shop management features missing

---

## 🎯 What Needs to Be Built

### **Phase 2: Complete Authentication & Authorization (30% remaining)**

#### **1. Email Verification System**
**Purpose:** Verify user email addresses before account activation

**What to Build:**
```typescript
// New endpoints needed:
POST /api/auth/send-verification-email
POST /api/auth/verify-email
POST /api/auth/resend-verification-email
```

**How It Works:**
1. User registers → Account created with `emailVerified: false`
2. System sends verification email with token/link
3. User clicks link → Email verified → Account activated
4. Unverified users can login but have limited access

**Database Changes Needed:**
```prisma
// Add to User model in user.prisma
model User {
  // ... existing fields ...
  emailVerified     Boolean   @default(false)
  emailVerifiedAt   DateTime?
  verificationToken String?   @unique
}
```

#### **2. Enhanced Security Features**

**Account Lockout:**
- Lock account after 5 failed login attempts
- Auto-unlock after 30 minutes
- Send email notification on lockout

**Session Management:**
- Redis-based session tracking
- Multiple device support
- "View active sessions" feature
- "Logout all devices" functionality

**Security Logs:**
- Track all authentication events
- IP address logging (already partially done)
- Device fingerprinting
- Suspicious activity alerts

#### **3. Two-Factor Authentication (2FA)** (Optional)
- TOTP-based 2FA (Google Authenticator compatible)
- Backup codes generation
- 2FA enrollment flow
- 2FA verification on login

---

### **Phase 3: Vendors & Shop Management (100% new)**

#### **1. Vendor Module Structure**

Create new module following your existing pattern:

```
src/modules/vendor/
├── vendor.controller.ts    # HTTP request handlers
├── vendor.service.ts       # Business logic
├── vendor.routes.ts        # Route definitions
├── vendor.validation.ts    # Zod schemas
└── vendor.types.ts         # TypeScript interfaces
```

#### **2. Vendor Registration Flow**

**Step 1: Initial Application**
```
User (CUSTOMER role) → Apply to become vendor → Fill business details
```

**Endpoints:**
```typescript
POST /api/vendors/apply
// Body: {
//   businessName, description, email, phone,
//   taxId, businessLicense, category, etc.
// }
```

**Process:**
1. Validate user eligibility (email verified, not already a vendor)
2. Create Vendor record with status=PENDING
3. Upload business documents (logo, license)
4. Send application confirmation email
5. Notify admins for review

**Step 2: Admin Review**
```
Admin reviews application → Approve/Reject → Send notification
```

**Endpoints:**
```typescript
GET  /api/admin/vendors/pending      # List pending applications
POST /api/admin/vendors/:id/approve  # Approve vendor
POST /api/admin/vendors/:id/reject   # Reject with reason
```

**Step 3: Vendor Onboarding**
```
Approved vendor → Complete profile → Set up shop → Go live
```

**Endpoints:**
```typescript
POST /api/vendors/onboarding/complete
// Complete shop setup: logo, banner, policies, etc.
```

#### **3. Vendor Dashboard**

**Profile Management:**
```typescript
GET    /api/vendors/me              # Get my vendor profile
PUT    /api/vendors/me              # Update vendor profile
PATCH  /api/vendors/me/logo         # Update logo
PATCH  /api/vendors/me/banner       # Update banner
GET    /api/vendors/me/stats        # Dashboard statistics
```

**Stats to Show:**
- Total sales (current month, all time)
- Total orders (pending, processing, completed)
- Product count (active, draft)
- Average rating
- Revenue charts (daily, weekly, monthly)
- Top-selling products
- Recent orders

#### **4. Shop Settings**

**Business Information:**
- Business name, description
- Contact: email, phone, website
- Tax ID, business license
- Operating hours
- Timezone

**Branding:**
- Shop logo
- Shop banner
- Color theme (future enhancement)
- Custom shop URL slug

**Policies:**
- Return policy
- Shipping policy
- Terms of service
- Privacy policy

**Financial:**
- Payment methods accepted
- Payout preferences
- Commission rate (read-only, set by admin)
- Stripe/PayPal integration

#### **5. Vendor Team Management**

**Team Member Roles:**
```typescript
enum VendorRole {
  OWNER       // Full access (original vendor)
  ADMIN       // Manage products, orders, team (except owner removal)
  MODERATOR   // Handle customer service, reviews
  STAFF       // View-only access to orders, basic updates
}
```

**Endpoints:**
```typescript
POST   /api/vendors/team/invite      # Invite team member
GET    /api/vendors/team              # List team members
PUT    /api/vendors/team/:id/role    # Update member role
DELETE /api/vendors/team/:id          # Remove team member
POST   /api/vendors/team/accept/:token # Accept invitation
```

**How It Works:**
1. Vendor owner invites user by email
2. System sends invitation email with token
3. User accepts → VendorMember created with role
4. Team member can now access vendor dashboard based on role
5. Permissions enforced via middleware

#### **6. Vendor Verification System**

**Verification Levels:**
- Unverified (newly approved)
- Email Verified
- Phone Verified
- Identity Verified (KYC)
- Business Verified (documents checked)

**Verification Process:**
```typescript
POST /api/vendors/verification/phone    # Send phone OTP
POST /api/vendors/verification/verify-phone
POST /api/vendors/verification/identity # Upload ID documents
POST /api/vendors/verification/business # Upload business docs
```

**Benefits of Verification:**
- Higher trust badge on shop
- Better search ranking
- Access to premium features
- Higher payout limits

#### **7. Vendor Suspension/Ban System**

**Admin Actions:**
```typescript
POST /api/admin/vendors/:id/suspend  # Temporary suspension
POST /api/admin/vendors/:id/ban      # Permanent ban
POST /api/admin/vendors/:id/reactivate # Restore access
```

**Reasons for Suspension:**
- Policy violations
- Fake products
- Poor customer service
- Repeated complaints
- Fraudulent activity

**What Happens:**
- Status changed to SUSPENDED/BANNED
- All products become inactive
- Orders still fulfilled (if already placed)
- Shop hidden from public search
- Vendor notified via email

---

## 🔧 Implementation Architecture

### **Authentication Flow (Enhanced)**

```mermaid
graph TD
    A[User Register] --> B{Email Verification Needed?}
    B -->|Yes| C[Send Verification Email]
    C --> D[User Clicks Link]
    D --> E[Email Verified]
    E --> F[Full Account Access]
    B -->|No| F
    
    G[User Login] --> H{Account Locked?}
    H -->|Yes| I[Show Lockout Message]
    H -->|No| J{Credentials Valid?}
    J -->|No| K[Increment Failed Attempts]
    K --> L{Attempts >= 5?}
    L -->|Yes| M[Lock Account]
    L -->|No| N[Show Error]
    J -->|Yes| O{Email Verified?}
    O -->|No| P[Limited Access]
    O -->|Yes| Q[Generate Tokens]
    Q --> R[Set Cookies]
    R --> S[Create Session in Redis]
    S --> T[Full Access Granted]
```

### **Vendor Application Flow**

```mermaid
graph TD
    A[Customer User] --> B[Click 'Become a Vendor']
    B --> C[Fill Application Form]
    C --> D[Upload Documents]
    D --> E[Submit Application]
    E --> F[Status: PENDING]
    F --> G[Admin Reviews]
    G --> H{Approved?}
    H -->|Yes| I[Status: ACTIVE]
    H -->|No| J[Status: REJECTED]
    I --> K[Send Approval Email]
    J --> L[Send Rejection Email with Reason]
    K --> M[Vendor Dashboard Access]
    M --> N[Complete Onboarding]
    N --> O[Shop Goes Live]
```

### **Authorization Levels**

#### **Role Hierarchy:**
```
OWNER (Platform Super Admin)
  ├── Full system access
  └── Can manage ADMIN roles

ADMIN (Platform Admin)
  ├── Approve/reject vendors
  ├── Suspend/ban vendors
  ├── View all analytics
  └── Manage platform settings

MODERATOR (Platform Moderator)
  ├── Review products
  ├── Handle disputes
  └── Moderate reviews

VENDOR (Vendor Owner)
  ├── Manage own shop
  ├── Add products
  ├── View orders
  ├── Manage team
  └── View analytics

CUSTOMER (Regular User)
  ├── Browse products
  ├── Place orders
  └── Write reviews
```

#### **Permission-Based Access:**
```typescript
// Example: Product Management
if (user.role === 'VENDOR') {
  // Can only manage own products
  canEditProduct = product.vendorId === user.vendor.id
} else if (user.role === 'ADMIN') {
  // Can manage any product
  canEditProduct = true
}
```

---

## 📝 Database Schema Review

### **Existing Models (Already in Schema)**

#### **User Model** ([user.prisma](vscode-file://vscode-app/c:/Users/alihasan/AppData/Local/Programs/Microsoft%20VS%20Code/resources/app/out/vs/code/electron-sandbox/workbench/workbench.html))
```prisma
model User {
  id                  String    @id @default(uuid())
  email               String    @unique
  password            String?
  role                Role      @default(CUSTOMER)
  
  // Vendor relation (1:1)
  vendor              Vendor?   @relation("UserVendor")
  
  // Team memberships (M:N through VendorMember)
  vendorMemberships   VendorMember[]
}
```

**What to Add:**
```prisma
model User {
  // ... existing fields ...
  
  // Email verification
  emailVerified       Boolean   @default(false)
  emailVerifiedAt     DateTime?
  verificationToken   String?   @unique
  
  // Account security
  twoFactorSecret     String?
  twoFactorEnabled    Boolean   @default(false)
  backupCodes         String[]
}
```

#### **Vendor Model** ([vendor.prisma](vscode-file://vscode-app/c:/Users/alihasan/AppData/Local/Programs/Microsoft%20VS%20Code/resources/app/out/vs/code/electron-sandbox/workbench/workbench.html))
```prisma
model Vendor {
  id                    String        @id @default(uuid())
  userId                String        @unique
  user                  User          @relation("UserVendor")
  businessName          String
  slug                  String        @unique
  status                VendorStatus  @default(PENDING)
  
  // Already has all needed fields!
  logo                  File?
  banner                File?
  email                 String
  phone                 String?
  taxId                 String?
  businessLicense       String?
  commissionRate        Decimal
  
  // Relations
  products              Product[]
  orders                Order[]
  vendorMembers         VendorMember[]
  payouts               Payout[]
  reviews               VendorReview[]
}
```

**What to Add:**
```prisma
model Vendor {
  // ... existing fields ...
  
  // Verification
  emailVerified         Boolean   @default(false)
  phoneVerified         Boolean   @default(false)
  identityVerified      Boolean   @default(false)
  businessVerified      Boolean   @default(false)
  verificationLevel     Int       @default(0)
  
  // Application tracking
  appliedAt             DateTime  @default(now())
  reviewedAt            DateTime?
  reviewedBy            String?   // Admin user ID
}
```

#### **VendorMember Model** ([vendor.prisma](vscode-file://vscode-app/c:/Users/alihasan/AppData/Local/Programs/Microsoft%20VS%20Code/resources/app/out/vs/code/electron-sandbox/workbench/workbench.html))
```prisma
model VendorMember {
  id          String     @id @default(uuid())
  vendorId    String
  vendor      Vendor     @relation(...)
  userId      String
  user        User       @relation(...)
  role        VendorRole @default(STAFF)
  permissions Json?
  invitedAt   DateTime   @default(now())
  acceptedAt  DateTime?
}
```

**What to Add:**
```prisma
model VendorMember {
  // ... existing fields ...
  
  // Invitation system
  invitationToken String?   @unique
  invitedEmail    String?
  expiresAt       DateTime?
  status          String    @default("PENDING") // PENDING, ACCEPTED, EXPIRED
}
```

---

## 🚀 Implementation Steps

### **Step 1: Enhance Authentication (Phase 2)**

1. **Add Email Verification**
   - Update User model with verification fields
   - Create verification email template
   - Build verification endpoints
   - Add middleware to check verification status

2. **Implement Account Lockout**
   - Add failed login attempt tracking
   - Auto-lock after threshold
   - Auto-unlock mechanism
   - Email notifications

3. **Redis Session Management**
   - Store active sessions in Redis
   - Track device information
   - "Active sessions" endpoint
   - "Logout all devices" feature

### **Step 2: Build Vendor Module (Phase 3)**

1. **Create Vendor Module Structure**
   ```bash
   mkdir src/modules/vendor
   touch src/modules/vendor/vendor.{controller,service,routes,validation,types}.ts
   ```

2. **Implement Vendor Application**
   - Application form validation
   - Document upload handling
   - Admin review workflow
   - Approval/rejection emails

3. **Build Vendor Dashboard**
   - Profile management endpoints
   - Statistics calculation
   - Shop settings CRUD
   - Analytics data aggregation

4. **Team Management**
   - Invitation system
   - Role-based permissions
   - Team member CRUD
   - Permission enforcement middleware

5. **Verification System**
   - Phone verification (SMS/OTP)
   - Document upload for KYC
   - Verification status tracking
   - Trust badge display

### **Step 3: Admin Tools**

1. **Vendor Management Panel**
   - List all vendors (with filters)
   - Pending applications review
   - Approve/reject workflow
   - Suspend/ban functionality
   - Vendor analytics

2. **Platform Analytics**
   - Total vendors count
   - Active vs suspended vendors
   - Revenue by vendor
   - Commission collected
   - Growth metrics

---

## 📂 File Structure After Implementation

```
src/
├── modules/
│   ├── auth/                    # ✅ Already exists (enhance)
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.routes.ts
│   │   ├── auth.validation.ts
│   │   └── strategies/          # NEW
│   │       └── google.strategy.ts
│   │
│   ├── vendor/                  # 🆕 NEW MODULE
│   │   ├── vendor.controller.ts
│   │   ├── vendor.service.ts
│   │   ├── vendor.routes.ts
│   │   ├── vendor.validation.ts
│   │   ├── vendor.types.ts
│   │   └── vendor-member.service.ts
│   │
│   ├── admin/                   # 🆕 NEW MODULE
│   │   ├── admin.controller.ts
│   │   ├── admin.service.ts
│   │   ├── admin.routes.ts
│   │   └── vendor-management.service.ts
│   │
│   └── user/                    # ✅ Already exists
│
├── middlewares/
│   ├── auth.middleware.ts       # ✅ Already exists (enhance)
│   ├── vendor.middleware.ts     # 🆕 NEW
│   └── email-verified.middleware.ts # 🆕 NEW
│
├── services/
│   ├── email.service.ts         # ✅ Already exists (enhance)
│   ├── sms.service.ts           # 🆕 NEW (for phone verification)
│   ├── session.service.ts       # 🆕 NEW (Redis sessions)
│   └── verification.service.ts  # 🆕 NEW (KYC, documents)
│
└── utils/
    ├── jwt.util.ts              # ✅ Already exists
    ├── slug.util.ts             # ✅ Already exists
    └── crypto.util.ts           # 🆕 NEW (token generation)
```

---

## 🔐 Security Considerations

### **Authentication Security**
- ✅ Passwords hashed with bcrypt (already implemented)
- ✅ JWT tokens with short expiration (already implemented)
- ✅ HTTP-only cookies (already implemented)
- 🆕 Email verification before full access
- 🆕 Account lockout after failed attempts
- 🆕 Session invalidation on suspicious activity
- 🆕 IP-based rate limiting per user

### **Vendor Security**
- Verify business documents before approval
- Monitor for suspicious vendor activity
- Automatic suspension on policy violations
- Regular security audits of vendor data
- Restrict vendor access to own data only
- Team member permissions strictly enforced

### **Data Protection**
- Sensitive vendor data encrypted at rest
- PII (Personal Identifiable Information) protection
- GDPR compliance for EU customers
- Data retention policies
- Secure file upload validation
- Prevent SQL injection (Prisma handles this)

---

## 🧪 Testing Strategy

### **Unit Tests**
```typescript
// Example: Vendor Service Tests
describe('VendorService', () => {
  describe('createApplication', () => {
    it('should create vendor application with PENDING status')
    it('should throw error if user already has vendor')
    it('should upload logo and banner files')
    it('should send confirmation email')
  })
  
  describe('approveVendor', () => {
    it('should change status to ACTIVE')
    it('should send approval email')
    it('should allow only ADMIN role')
  })
})
```

### **Integration Tests**
```typescript
// Example: Vendor API Tests
describe('POST /api/vendors/apply', () => {
  it('should create vendor application successfully')
  it('should return 401 if not authenticated')
  it('should return 400 if email not verified')
  it('should return 409 if user already is vendor')
})
```

---

## 📊 API Endpoints Summary

### **Phase 2: Authentication (Enhanced)**
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/refresh
GET    /api/auth/google
GET    /api/auth/google/callback

🆕 POST   /api/auth/send-verification-email
🆕 POST   /api/auth/verify-email
🆕 GET    /api/auth/sessions             # List active sessions
🆕 DELETE /api/auth/sessions/:id         # Logout specific session
🆕 DELETE /api/auth/sessions/all         # Logout all devices

POST   /api/auth/forgot-password
POST   /api/auth/verify-otp
POST   /api/auth/reset-password
```

### **Phase 3: Vendor Management**
```
🆕 POST   /api/vendors/apply              # Apply to become vendor
🆕 GET    /api/vendors/me                 # Get my vendor profile
🆕 PUT    /api/vendors/me                 # Update my profile
🆕 PATCH  /api/vendors/me/logo            # Update logo
🆕 PATCH  /api/vendors/me/banner          # Update banner
🆕 GET    /api/vendors/me/stats           # Dashboard stats
🆕 GET    /api/vendors/:slug              # Public shop profile

🆕 POST   /api/vendors/team/invite        # Invite team member
🆕 GET    /api/vendors/team               # List team
🆕 PUT    /api/vendors/team/:id/role      # Update role
🆕 DELETE /api/vendors/team/:id           # Remove member

🆕 POST   /api/vendors/verification/phone
🆕 POST   /api/vendors/verification/identity
🆕 POST   /api/vendors/verification/business

🆕 GET    /api/admin/vendors              # List all vendors
🆕 GET    /api/admin/vendors/pending      # Pending applications
🆕 POST   /api/admin/vendors/:id/approve  # Approve vendor
🆕 POST   /api/admin/vendors/:id/reject   # Reject vendor
🆕 POST   /api/admin/vendors/:id/suspend  # Suspend vendor
🆕 POST   /api/admin/vendors/:id/ban      # Ban vendor
```

---

## 🎨 Frontend Integration Notes

### **Authentication Flow**
```javascript
// Login
const response = await fetch('/api/auth/login', {
  method: 'POST',
  credentials: 'include', // Important for cookies
  body: JSON.stringify({ email, password })
})
// Tokens stored in HTTP-only cookies automatically

// Authenticated requests
fetch('/api/vendors/me', {
  credentials: 'include' // Sends cookies
})
```

### **Vendor Dashboard Components**
- Vendor Profile Form
- Logo/Banner Upload Component
- Team Management Table
- Statistics Dashboard
- Verification Status Widget
- Shop Settings Panel

---

## 🔄 Migration Plan

### **Database Migrations**
```bash
# Step 1: Update User model
npx prisma migrate dev --name add_email_verification

# Step 2: Update Vendor model
npx prisma migrate dev --name add_vendor_verification

# Step 3: Update VendorMember model
npx prisma migrate dev --name add_vendor_invitation_system
```

### **Data Migration**
```typescript
// Mark all existing users as email verified
await prisma.user.updateMany({
  where: { emailVerified: false },
  data: { 
    emailVerified: true,
    emailVerifiedAt: new Date()
  }
})

// Set default verification levels for existing vendors
await prisma.vendor.updateMany({
  where: { verificationLevel: null },
  data: { verificationLevel: 0 }
})
```

---

## 📅 Estimated Timeline

### **Phase 2: Authentication Enhancement**
- Email Verification: 2-3 days
- Account Lockout: 1 day
- Session Management: 2-3 days
- **Total: 5-7 days**

### **Phase 3: Vendor Management**
- Vendor Module Setup: 1 day
- Application Flow: 3-4 days
- Dashboard & Stats: 3-4 days
- Team Management: 2-3 days
- Verification System: 2-3 days
- Admin Tools: 2-3 days
- **Total: 13-18 days**

### **Testing & Documentation**
- Unit Tests: 3-4 days
- Integration Tests: 2-3 days
- API Documentation: 1-2 days
- **Total: 6-9 days**

**Grand Total: 24-34 days (about 1-1.5 months)**

---

## 🎯 Success Criteria

### **Phase 2 Complete When:**
- ✅ Email verification working end-to-end
- ✅ Account lockout prevents brute force attacks
- ✅ Sessions tracked and manageable via API
- ✅ All authentication flows tested
- ✅ Security audit passed

### **Phase 3 Complete When:**
- ✅ Vendors can apply and get approved
- ✅ Vendor dashboard fully functional
- ✅ Team management working
- ✅ Verification system operational
- ✅ Admin can manage all vendors
- ✅ All vendor flows tested
- ✅ API documentation complete

---

## 📚 Next Steps

1. **Review this plan** - Make sure everything aligns with your vision
2. **Prioritize features** - What's most important to build first?
3. **Database updates** - Shall we add the new fields to the schema?
4. **Start building** - Begin with vendor application flow?

**Which would you like to start with?**
- Option A: Complete email verification system first (Phase 2)
- Option B: Jump into vendor application flow (Phase 3)
- Option C: Build both in parallel (I'll help prioritize)

Let me know what you think! 🚀
