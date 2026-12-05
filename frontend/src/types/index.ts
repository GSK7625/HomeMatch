// Common API response matching ASP.NET Core ApiResponse<T>
export interface ApiResponse<T> {
  isSuccess: boolean;
  status?: number;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
  timestamp: string;
}

export interface SystemStatus {
  application: string;
  version: string;
  modules: string[];
  status: string;
  serverTime: string;
}

export interface HealthCheck {
  status: string;
  timestamp: string;
  environment: string;
}

// User & Auth types
export type UserRole = "Tenant" | "Landlord" | "Admin";

export interface CurrentUserProfile {
  id?: number | string;
  accountId?: string;
  email: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  displayName: string;
  role: UserRole;
  phoneNumber?: string | null;
  avatarUrl?: string;
  dateOfBirth?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | string | null;
  notifyPush?: boolean;
  emailConfirmed?: boolean;
  emailVerified?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface UpdateProfilePayload {
  fullName: string;
  phoneNumber?: string | null;
  dateOfBirth?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface NotificationSettings {
  notifyPush: boolean;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  expiresInSeconds?: number;
}

export interface LoginResponse {
  token: string;
  user?: CurrentUserProfile;
}

// Listing / Property types
export type RoomStatus = "Còn trống" | "Đã thuê" | "Tạm ngừng";

export interface NearbyPOI {
  name: string;
  distance: string;
  type: "school" | "transit" | "market" | "hospital";
}

export interface TenantReview {
  id: string;
  author: string;
  role: string;
  rating: number;
  date: string;
  content: string;
  avatar?: string;
}

export interface PropertyListing {
  distanceMeters?: number | null;
  propertyType?: string | null;
  id: string;
  slug?: string | null;
  roomId?: number;
  title: string;
  description: string;
  address: string;
  ward: string;
  district: string;
  city: string;
  price: number; // VND/month
  deposit: number; // VND
  area: number | null; // m2
  roomType: string;
  status: RoomStatus;
  images: string[];
  amenities: string[];
  landlordId: string;
  landlordName?: string | null;
  landlordPhone?: string | null;
  landlordAvatar?: string;
  isVerifiedLandlord?: boolean;
  rating?: number;
  reviewCount?: number;
  discountTag?: string;
  tags?: string[];
  nearbyPOIs?: NearbyPOI[];
  reviews?: TenantReview[];
  electricityPrice?: number | null; // VND/kWh
  waterPrice?: number | null; // VND/m3
  serviceFee?: number | null; // VND/month
  latitude?: number | null;
  longitude?: number | null;
  createdAt: string;
  viewCount: number;
  isFeatured?: boolean;
}

// Viewing Appointment types
export type ViewingStatus = "Chờ xác nhận" | "Đã xác nhận" | "Đã hủy" | "Đã hoàn thành";

export interface ViewingAppointment {
  id: string;
  listingId: string;
  listingTitle: string;
  listingAddress: string;
  listingImage: string;
  tenantId: string;
  tenantName: string;
  tenantPhone: string;
  landlordId: string;
  scheduledTime: string; // ISO date string
  note?: string;
  status: ViewingStatus;
  createdAt: string;
}

// Contract & Leasing types
export type ContractStatus = "Còn hiệu lực" | "Sắp hết hạn" | "Đã kết thúc" | "Đã hủy";

export interface LeaseContract {
  id: string;
  contractNumber: string;
  listingId: string;
  roomName: string;
  tenantId: string;
  tenantName: string;
  tenantPhone: string;
  tenantCccd?: string;
  landlordId: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  depositAmount: number;
  paymentCycle: number; // Số tháng thanh toán 1 lần (1, 3, 6)
  status: ContractStatus;
  terms?: string;
  daysRemaining?: number;
}

// Billing & Utilities types
export type BillStatus = "Chưa thanh toán" | "Thanh toán một phần" | "Đã thanh toán" | "Quá hạn";

export interface UtilityReading {
  id: string;
  roomId: string;
  roomName: string;
  period: string; // MM/YYYY
  electricityStart: number;
  electricityEnd: number;
  electricityUsed: number;
  waterStart: number;
  waterEnd: number;
  waterUsed: number;
  recordedAt: string;
}

export interface MonthlyBill {
  id: string;
  contractId: string;
  roomName: string;
  tenantName: string;
  period: string; // MM/YYYY
  rentAmount: number;
  electricityUsage: number;
  electricityCost: number;
  waterUsage: number;
  waterCost: number;
  serviceCost: number;
  totalDue: number;
  paidAmount: number;
  remainingDebt: number; // Conno = Tongphaithu - Tongdathanhtoan
  dueDate: string;
  status: BillStatus;
}

// Messaging types
export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  content: string;
  timestamp: string;
  isRead: boolean;
  listingId?: string;
}

export interface ChatConversation {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerRole: UserRole;
  partnerAvatar?: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  listingTitle?: string;
}

// Admin types
export interface SystemReport {
  id: string;
  targetId: string;
  targetType: "Tin đăng" | "Chủ nhà" | "Người dùng";
  targetTitle: string;
  reporterName: string;
  reporterEmail: string;
  reason: string;
  evidence?: string;
  status: "Chờ xử lý" | "Đã xử lý" | "Đã bác bỏ";
  createdAt: string;
}

// ============================================================================
// Backend API DTOs for Mục 3.3 (Viewings & Messaging) & Mục 3.4 (Tenant Overview & Notifications)
// ============================================================================

export type BackendViewingStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

export interface VirtualViewingDto {
  id: number;
  roomUrl: string;
  status: string;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt: string;
}

export interface ViewingAppointmentDto {
  id: number;
  tenantId: number;
  tenantName: string;
  tenantPhone?: string | null;
  listingId: number;
  listingTitle: string;
  listingPrice: number;
  listingAddress?: string | null;
  listingPrimaryImageUrl?: string | null;
  landlordId: number;
  landlordName: string;
  landlordPhone?: string | null;
  appointmentTime: string;
  durationMinutes: number;
  notes?: string | null;
  status: BackendViewingStatus;
  cancelledBy?: string | null;
  cancelledReason?: string | null;
  remindAt?: string | null;
  isReminded: boolean;
  virtualViewing?: VirtualViewingDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface PagedViewingAppointmentsDto {
  items: ViewingAppointmentDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface BookViewingAppointmentBody {
  listingId: number;
  appointmentTime: string;
  durationMinutes?: number;
  notes?: string;
  isVirtualViewing?: boolean;
}

// Mục 3.3.2: Messaging DTOs
export interface MessageDto {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  messageType: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface ConversationDto {
  id: number;
  conversationType: string;
  listingId?: number | null;
  listingTitle?: string | null;
  listingPrice?: number | null;
  listingPrimaryImageUrl?: string | null;
  initiatorId: number;
  initiatorName: string;
  recipientId: number;
  recipientName: string;
  partnerId: number;
  partnerName: string;
  partnerPhone?: string | null;
  lastMessageContent?: string | null;
  lastMessageSenderId?: number | null;
  unreadCount: number;
  lastMessageAt: string;
  createdAt: string;
}

export interface MessageDraftDto {
  id: number;
  conversationId: number;
  authorId: number;
  source: string;
  content: string;
  updatedAt: string;
}

export interface PagedConversationsDto {
  items: ConversationDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface PagedMessagesDto {
  conversation: ConversationDto;
  items: MessageDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface StartConversationBody {
  listingId: number;
  recipientUserId?: number;
  initialMessage?: string;
}

export interface SendMessageBody {
  content: string;
  messageType?: string;
}

export interface SaveMessageDraftBody {
  content: string;
  source?: string;
}

// Mục 3.4.3: Notifications DTOs
export interface NotificationDto {
  id: number;
  userId: number;
  title: string;
  content: string;
  type: string;
  referenceType?: string | null;
  referenceId?: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface PagedNotificationsDto {
  items: NotificationDto[];
  unreadCount: number;
  page: number;
  pageSize: number;
  totalCount: number;
}

// Mục 3.4.1 & 3.4.2: Tenant Dashboard & Viewed Listings DTOs
export interface TenantDashboardSummaryDto {
  tenantId: number;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  totalViewedListings: number;
  totalSavedListings: number;
  totalAppointments: number;
  totalConversations: number;
}

export interface ViewedListingContractItem {
  viewId: number;
  listingId: number;
  roomId: number;
  landlordId: number;
  landlordName: string;
  title: string;
  price: number;
  areaSqm: number;
  address?: string | null;
  primaryImageUrl?: string | null;
  isPublished: boolean;
  viewedAt: string;
}

export interface PagedViewedListingsDto {
  items: ViewedListingContractItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}


// ============================================================================
// Properties & Rooms Module DTOs (/api/v1/properties)
// ============================================================================
export interface PropertyDto {
  id: number;
  name: string;
  provinceCode: string;
  wardCode: string;
  addressDetail: string;
  propertyType: "APARTMENT" | "BOARDING_HOUSE" | "SERVICED_APARTMENT" | "HOMESTAY" | string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface RoomDto {
  id: number;
  propertyId: number;
  roomNumber: string;
  floor: number;
  areaSqm: number;
  roomType: "SINGLE" | "STUDIO" | "1B1B" | "2B1B" | "DORMITORY" | string;
  maxOccupants: number;
  basePrice?: number;
  status: "AVAILABLE" | "RENTED" | "SUSPENDED" | string;
  availableFrom: string;
  amenityIds: number[];
}

export interface TariffDto {
  id: number;
  propertyId: number;
  roomId?: number | null;
  tariffType: "ELECTRICITY" | "WATER" | "INTERNET" | "SERVICE" | "CLEANING" | "PARKING" | string;
  calcMethod: "PER_KWH" | "PER_M3" | "PER_PERSON" | "FIXED_PER_MONTH" | "FREE" | string;
  unitPrice: number;
}

export interface AmenityDto {
  id: number;
  code: string;
  name: string;
  isActive?: boolean;
}

export interface RoomTypeDto {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface ProvinceDto {
  code: string;
  name: string;
  fullName: string;
}

export interface WardDto {
  code: string;
  name: string;
  fullName: string;
  provinceCode: string;
}

export interface GeocodingResult {
  latitude: number;
  longitude: number;
  formattedAddress: string;
  addressDetail: string;
  provinceCode: string | null;
  provinceName: string | null;
  wardCode: string | null;
  wardName: string | null;
  matchStatus: "MATCHED" | "PARTIAL" | "NEEDS_CONFIRMATION";
  precision: "BUILDING" | "STREET" | "AREA";
}

export interface CreatePropertyBody {
  name: string;
  provinceCode: string;
  wardCode: string;
  addressDetail: string;
  propertyType: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface UpdatePropertyBody {
  name?: string;
  provinceCode?: string;
  wardCode?: string;
  addressDetail?: string;
  propertyType?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CreateRoomBody {
  roomNumber: string;
  floor: number;
  areaSqm: number;
  roomType: string;
  maxOccupants: number;
  basePrice?: number;
  availableFrom?: string | null;
  amenityIds?: number[];
}

export interface UpdateRoomBody {
  roomNumber?: string;
  floor?: number;
  areaSqm?: number;
  roomType?: string;
  maxOccupants?: number;
  basePrice?: number;
  availableFrom?: string | null;
  amenityIds?: number[];
}

export interface TariffItemBody {
  tariffType: string;
  calcMethod: string;
  unitPrice: number;
}

export interface SetPropertyTariffsBody {
  roomId?: number | null;
  tariffs: TariffItemBody[];
}

// ============================================================================
// Listings Module DTOs (/api/v1/listings)
// ============================================================================
export interface ListingSummaryDto {
  distanceMeters?: number | null;
  roomTypeName?: string | null;
  wardName?: string | null;
  propertyType?: string | null;
  id: number;
  roomId: number;
  title: string;
  slug: string;
  price: number;
  depositAmount?: number;
  status: "Draft" | "PendingApproval" | "Published" | "Hidden" | "Rejected" | "Banned" | string;
  coverImageUrl?: string | null;
  isFeatured?: boolean;
  areaSqm?: number | null;
  roomType?: string | null;
  districtName?: string | null;
  provinceName?: string | null;
  addressDetail?: string | null;
  electricityPrice?: number | null;
  waterPrice?: number | null;
  amenities?: string[];
  latitude?: number | null;
  longitude?: number | null;
}

export interface SearchListingsParams {
  propertyType?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
  minPrice?: number;
  maxPrice?: number;
  provinceCode?: string;
  wardCode?: string;
  keyword?: string;
  roomType?: string;
  occupants?: number;
  minArea?: number;
  maxArea?: number;
  amenityIds?: number[];
  page?: number;
  pageSize?: number;
}

export interface SearchListingsDto {
  items: ListingSummaryDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ListingMapPinDto {
  id: number;
  roomId: number;
  title: string;
  slug?: string | null;
  price: number;
  coverImageUrl?: string | null;
  areaSqm?: number | null;
  roomType?: string | null;
  roomTypeName?: string | null;
  addressDetail?: string | null;
  wardName?: string | null;
  districtName?: string | null;
  provinceName?: string | null;
  latitude: number;
  longitude: number;
  distanceMeters?: number | null;
}

export interface MapViewportBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface SearchMapPinsParams extends Omit<SearchListingsParams, "page" | "pageSize"> {
  minLat?: number;
  maxLat?: number;
  minLng?: number;
  maxLng?: number;
  limit?: number;
}

export interface SearchMapPinsDto {
  items: ListingMapPinDto[];
  totalCount: number | null;
  limit: number;
  truncated: boolean;
}

export interface ListingImageDto {
  id: number;
  imageUrl: string;
  isPrimary: boolean;
  sortOrder: number;
  mediaType?: string;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
}

export interface ListingReviewDto {
  revision: number;
  reviewedBy?: number | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  publishedAt?: string | null;
}

export interface ListingDetailDto {
  id: number;
  roomId: number;
  landlordId: number;
  title: string;
  slug: string;
  description: string;
  price: number;
  depositAmount: number;
  minLeaseMonths: number;
  houseRules?: string | null;
  allowPets?: boolean;
  hasCurfew?: boolean;
  curfewTime?: string | null;
  status: string;
  isFeatured?: boolean;
  viewCount: number;
  expiresAt?: string | null;
  longitude?: number | null;
  latitude?: number | null;
  images: ListingImageDto[];
  review?: ListingReviewDto | null;
}

export interface PublicListingDetailDto extends ListingDetailDto {
  room: {
    id: number;
    roomNumber: string;
    floor: number;
    areaSqm: number;
    roomType: string;
    roomTypeName?: string | null;
    maxOccupants: number;
    status: string;
    availableFrom: string;
    amenities: Array<{ id: number; code: string; name: string }>;
  };
  property: {
    id: number;
    name: string;
    propertyType: string;
    provinceCode: string;
    provinceName: string;
    wardCode: string;
    wardName: string;
    districtName?: string | null;
    addressDetail: string;
  };
  tariffs: Array<{
    id: number;
    tariffType: string;
    calcMethod: string;
    unitPrice: number;
  }>;
}

export interface SavedListingDto {
  id: number;
  listingId: number;
  listing: ListingSummaryDto;
  createdAt: string;
}

export interface CreateListingBody {
  roomId: number;
  title: string;
  description: string;
  price: number;
  depositAmount: number;
  minLeaseMonths: number;
  houseRules?: string | null;
}

export interface UpdateListingBody {
  title?: string;
  description?: string;
  price?: number;
  depositAmount?: number;
  minLeaseMonths?: number;
  houseRules?: string | null;
}

export interface AddListingImageBody {
  imageUrl: string;
  isPrimary?: boolean;
  sortOrder?: number;
  mediaType?: string;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
}

export interface UpdateListingImageBody {
  isPrimary?: boolean;
  sortOrder?: number;
  mediaType?: string;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
}

export interface PendingListingsDto {
  items: ListingSummaryDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

// Landlord Dashboard & Financial Reports
export interface LandlordOverview {
  totalRooms: number;
  vacantRooms: number;
  rentedRooms: number;
  activeListings: number;
  occupancyRate: number;
}

export interface RevenueBreakdown {
  rentAmount: number;
  electricityAmount: number;
  waterAmount: number;
  serviceAmount: number;
}

export interface LandlordFinancials {
  totalReceivables: number;
  totalCollected: number;
  remainingDebt: number;
  collectionRate: number;
  breakdown: RevenueBreakdown;
}

export interface LandlordDebtItem {
  invoiceId: string;
  roomName: string;
  tenantName: string;
  tenantPhone: string;
  amount: number;
  dueDate: string;
  overdueDays: number;
  agingBucket: "Trong hạn" | "1-30 ngày" | "31-60 ngày" | ">60 ngày" | string;
}

export interface LandlordDebtAging {
  totalDebt: number;
  overdueDebt: number;
  currentAmount: number;
  overdue1To30Days: number;
  overdue31To60Days: number;
  overdueOver60Days: number;
  items: LandlordDebtItem[];
}

export interface LandlordDepositItem {
  contractId: string;
  contractCode: string;
  roomName: string;
  tenantName: string;
  depositAmount: number;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  depositStatus: string;
}

export interface LandlordDepositReport {
  totalActiveDeposits: number;
  activeContractsCount: number;
  items: LandlordDepositItem[];
}

export interface LandlordMarketingFunnel {
  activeListingsCount: number;
  totalViewsCount: number;
  newLeads: number;
  contactedLeads: number;
  viewingScheduledLeads: number;
  contractSignedLeads: number;
}

export interface LandlordViewingItem {
  appointmentId: string;
  scheduledTime: string;
  roomName: string;
  tenantName: string;
  tenantPhone: string;
  viewingType: string;
  status: string;
}

export interface LandlordDashboardData {
  overview: LandlordOverview;
  financials: LandlordFinancials;
  debtAging: LandlordDebtAging;
  deposits: LandlordDepositReport;
  marketingAndLeads: LandlordMarketingFunnel;
  viewingsToday: LandlordViewingItem[];
}

// ============================================================================
// Admin Management DTOs (/api/v1/admin/* & /api/v1/reports)
// ============================================================================
export interface AdminDashboardSummaryDto {
  period: string;
  fromUtc?: string | null;
  users: {
    totalUsers: number;
    totalTenants: number;
    totalLandlords: number;
    suspendedUsers: number;
    newUsersInPeriod: number;
  };
  properties: {
    totalProperties: number;
    totalRooms: number;
    availableRooms: number;
    rentedRooms: number;
    suspendedRooms: number;
    newRoomsInPeriod: number;
  };
  listings: {
    totalListings: number;
    publishedListings: number;
    pendingApprovalListings: number;
    hiddenListings: number;
    rejectedListings: number;
    draftListings: number;
    expiredListings: number;
    totalViews: number;
    newListingsInPeriod: number;
  };
  reports: {
    totalReports: number;
    pendingReports: number;
    resolvedReports: number;
    dismissedReports: number;
    newReportsInPeriod: number;
  };
}

export interface AdminUserItemDto {
  id: number;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  role: string;
  status: string;
  emailConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PagedAdminUsersDto {
  items: AdminUserItemDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface AdminListingItemDto {
  id: number;
  roomId: number;
  landlordId: number;
  landlordName: string;
  title: string;
  slug: string;
  price: number;
  depositAmount: number;
  status: string;
  coverImageUrl?: string | null;
  areaSqm?: number | null;
  roomType?: string | null;
  addressDetail?: string | null;
  viewCount: number;
  rejectionReason?: string | null;
  publishedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PagedAdminListingsDto {
  items: AdminListingItemDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ViolationReportDto {
  id: number;
  targetType: "LISTING" | "LANDLORD" | string;
  targetId: number;
  listingId?: number | null;
  targetTitle: string;
  reporterUserId: number;
  reporterName: string;
  reporterEmail: string;
  reason: string;
  description?: string | null;
  evidenceUrl?: string | null;
  status: "PENDING" | "RESOLVED" | "DISMISSED" | string;
  adminNote?: string | null;
  resolvedBy?: number | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface PagedViolationReportsDto {
  items: ViolationReportDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface CreateViolationReportBody {
  targetType: "LISTING" | "LANDLORD";
  targetId: number;
  listingId?: number | null;
  reason: string;
  description?: string;
  evidenceUrl?: string;
}

export interface ResolveViolationReportBody {
  resolution: "RESOLVED" | "DISMISSED";
  adminNote?: string;
  hideListing?: boolean;
}

export interface CreateCatalogItemBody {
  code: string;
  name: string;
  isActive?: boolean;
}

export interface UpdateCatalogItemBody {
  code?: string;
  name?: string;
  isActive?: boolean;
}

// ============================================================================
// Leasing Module DTOs (/api/v1/leasing/contracts)
// ============================================================================
export type LeasingContractStatus =
  | "DRAFT"
  | "PENDING_SIGNATURE"
  | "SIGNATURE_EXPIRED"
  | "REJECTED"
  | "SIGNED"
  | "ACTIVE"
  | "EXPIRED_PENDING_HANDOVER"
  | "HANDOVER_OVERDUE"
  | "COMPLETED"
  | "TERMINATED"
  | "CANCELLED"
  | string;

export type LeasingDepositStatus = "PENDING" | "PAID" | "REFUNDED" | "FORFEITED" | string;

export interface LeasingContractDto {
  id: number;
  contractCode: string;
  roomId: number;
  tenantId: number;
  landlordId: number;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  depositAmount: number;
  depositStatus: LeasingDepositStatus;
  billingDueDay: number;
  contractFileUrl?: string | null;
  documentSnapshot?: string | null;
  documentVersion: number;
  documentGeneratedAt?: string | null;
  status: LeasingContractStatus;
  signatureExpiresAt?: string | null;
  landlordSignedAt?: string | null;
  tenantSignedAt?: string | null;
  signedDocumentHash?: string | null;
  landlordSignatureData?: string | null;
  tenantSignatureData?: string | null;
  handoverDueAt?: string | null;
  handoverConfirmedAt?: string | null;
  handoverConfirmedBy?: number | null;
  actualOccupancyEndDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeasingDepositTransactionDto {
  id: number;
  contractId: number;
  transactionType: "RECEIVED" | "REFUNDED" | "DEDUCTED" | string;
  amount: number;
  reason?: string | null;
  recordedBy: number;
  createdAt: string;
}

export interface LeasingContractDetailDto extends LeasingContractDto {
  totalDepositReceived: number;
  totalDepositRefunded: number;
  totalDepositDeducted: number;
  currentDepositBalance: number;
  depositTransactions: LeasingDepositTransactionDto[];
}

export interface LeasingPagedContractsDto {
  items: LeasingContractDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface LeasingContractDocumentUrlDto {
  downloadUrl: string;
  documentHash?: string | null;
  objectKey: string;
  expiresAt: string;
}

export interface LeasingRequestOtpDto {
  maskedEmail: string;
  expiresAt: string;
  message: string;
}

export interface LeasingHandoverDetailsDto {
  contractId: number;
  contractCode: string;
  roomId: number;
  contractStatus: LeasingContractStatus;
  startDate: string;
  endDate: string;
  handoverDueAt?: string | null;
  isHandoverConfirmed: boolean;
  handoverConfirmedAt?: string | null;
  handoverConfirmedBy?: number | null;
  actualOccupancyEndDate?: string | null;
  isOccupancyReleased: boolean;
}

export interface CreateLeasingContractPayload {
  roomId: number;
  tenantId: number;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  depositAmount: number;
  billingDueDay: number;
  contractCode?: string;
  documentSnapshot?: string;
  signatureExpiresAt?: string;
  handoverDueAt?: string;
}

// ============================================================================
// Billing Module DTOs (/api/v1/billing)
// ============================================================================
export type BillingInvoiceStatus = "UNPAID" | "OVERDUE" | "PAID" | "CANCELLED" | string;
export type BillingPaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "EXPIRED" | string;
export type BillingPaymentMethod = "VNPAY" | "BANK_TRANSFER" | "CASH" | "MOMO" | string;

export interface BillingInvoiceDto {
  id: number;
  invoiceCode: string;
  contractId: number;
  landlordId: number;
  tenantId: number;
  roomId: number;
  propertyId: number;
  billingMonth: number;
  billingYear: number;
  rentAmount: number;
  electricityAmount: number;
  waterAmount: number;
  serviceAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  paidAt?: string | null;
  status: BillingInvoiceStatus;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BillingPaymentDto {
  id: number;
  paymentCode: string;
  invoiceId: number;
  amount: number;
  paymentMethod: BillingPaymentMethod;
  gatewayTransactionNo?: string | null;
  bankCode?: string | null;
  cardType?: string | null;
  gatewayResponseCode?: string | null;
  paymentUrl?: string | null;
  status: BillingPaymentStatus;
  expiredAt: string;
  completedAt?: string | null;
  createdAt: string;
}

export interface BillingUtilityReadingDto {
  id: number;
  propertyId: number;
  roomId: number;
  contractId: number;
  landlordId: number;
  tenantId: number;
  recordedBy: number;
  billingMonth: number;
  billingYear: number;
  electricityOld: number;
  electricityNew: number;
  electricityUsage: number;
  electricityUnitPrice: number;
  electricityCost: number;
  waterOld: number;
  waterNew: number;
  waterUsage: number;
  waterUnitPrice: number;
  waterCost: number;
  serviceCost: number;
  readingDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecordUtilityReadingPayload {
  contractId: number;
  billingMonth: number;
  billingYear: number;
  electricityOld: number;
  electricityNew: number;
  waterOld: number;
  waterNew: number;
  electricityUnitPriceOverride?: number | null;
  waterUnitPriceOverride?: number | null;
  serviceCostOverride?: number | null;
  readingDate?: string | null;
}

export interface BillingInvoiceDetailDto extends BillingInvoiceDto {
  contractCode?: string | null;
  payments: BillingPaymentDto[];
  utilityReading?: BillingUtilityReadingDto | null;
}

export interface BillingPagedInvoicesDto {
  items: BillingInvoiceDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface BillingDebtAgingGroupDto {
  groupCode: string;
  groupName: string;
  invoiceCount: number;
  totalAmount: number;
}

export interface BillingDebtSummaryDto {
  totalUnpaidDebt: number;
  totalOverdueDebt: number;
  totalUnpaidInvoices: number;
  totalOverdueInvoices: number;
  agingGroups: BillingDebtAgingGroupDto[];
}

export interface BillingDebtInvoiceDto {
  id: number;
  invoiceCode: string;
  contractId: number;
  landlordId: number;
  tenantId: number;
  roomId: number;
  propertyId: number;
  billingMonth: number;
  billingYear: number;
  totalAmount: number;
  dueDate: string;
  daysOverdue: number;
  agingGroup: string;
  status: BillingInvoiceStatus;
  createdAt: string;
}

export interface BillingPagedDebtInvoicesDto {
  items: BillingDebtInvoiceDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface VNPayIpnResult {
  rspCode: string;
  message: string;
}

// ============================================================================
// Messaging Leads DTOs (/api/v1/messaging/leads)
// ============================================================================
export type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "VIEWING_SCHEDULED"
  | "CONTRACT_SIGNED"
  | "LOST";

export interface LandlordLeadDto {
  id: number;
  tenantId: number;
  tenantName: string;
  tenantPhone?: string | null;
  tenantEmail?: string | null;
  listingId: number;
  listingTitle: string;
  roomId?: number | null;
  roomNumber?: string | null;
  propertyId?: number | null;
  propertyName?: string | null;
  status: LeadStatus;
  source: string;
  notes?: string | null;
  conversationId?: number | null;
  createdAt: string;
}

export interface LandlordLeadFilterOptionDto {
  listingId: number;
  listingTitle: string;
  roomId?: number | null;
  roomNumber?: string | null;
  propertyName?: string | null;
}

export interface LandlordLeadStatusSummaryDto {
  total: number;
  newCount: number;
  contactedCount: number;
  viewingScheduledCount: number;
  contractSignedCount: number;
  lostCount: number;
}

export interface LandlordLeadsResponseDto {
  items: LandlordLeadDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  summary: LandlordLeadStatusSummaryDto;
  listingOptions: LandlordLeadFilterOptionDto[];
}
