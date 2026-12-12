export type OrderStatus =
  | "pending_payment"
  | "awaiting_payment_verification"
  | "paid"
  | "confirmed"
  | "shipped"
  | "completed"
  | "cancelled";

export type PaymentStatus =
  "unpaid" | "awaiting_verification" | "paid" | "failed";

export type OrderItemPreviewDto = {
  productName: string;
  sku: string | null;
  qty: number;
  imageUrl: string | null;
};

export type OrderSummaryDto = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  grandTotal: number;
  createdAt: string;
  itemsPreview?: OrderItemPreviewDto[];
  itemCount?: number;
  soNumber?: string | null;
};

export type OrderItemDto = {
  id: string;
  productId: string | null;
  productName: string;
  sku: string | null;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl?: string | null;
};

export type BankAccountDto = {
  bank: string;
  account_no: string;
  account_name: string;
};

export type OrderStatusHistoryDto = {
  id: string;
  status: string;
  note: string | null;
  createdAt: string;
};

export type ProductionStepDto = {
  id: string;
  stepName: string;
  status: string;
  sortOrder: number;
};

export type FulfillmentMethod = "pickup" | "own_fleet" | "carrier";

export type OrderRequestDto = {
  id: string;
  requestType: "cancel" | "return";
  customerChannel: "retail" | "wholesale";
  status: "pending" | "approved" | "rejected" | "completed";
  reason: string;
  staffNote: string | null;
  createdAt: string;
};

export type PeakPayDto = {
  invoiceCode: string;
  url: string;
  live: boolean;
  amount: number;
};

export type PaymentSlipDto = {
  id: string;
  uploadedAt: string;
  verified: boolean;
  signedUrl: string | null;
};

export type OrderDetailDto = OrderSummaryDto & {
  subtotal: number;
  shippingFee: number;
  discount: number;
  customerName: string | null;
  customerPhone: string | null;
  shippingAddress: Record<string, unknown> | null;
  fulfillment: FulfillmentMethod | null;
  carrierName: string | null;
  trackingNumber: string | null;
  driverName: string | null;
  driverPhone: string | null;
  items: OrderItemDto[];
  bankAccounts: BankAccountDto[];
  paymentId: string | null;
  slips: PaymentSlipDto[];
  statusHistory: OrderStatusHistoryDto[];
  productionSteps: ProductionStepDto[];
  requests: OrderRequestDto[];
  peakPay: PeakPayDto | null;
  erpTrack?: {
    dealId: string | null;
    dealNumber: string | null;
    soNumber: string | null;
    soStatus: string | null;
    jobs: { number: string; status: string }[];
  } | null;
};

export type AdminOrderSummaryDto = OrderSummaryDto & {
  customerName: string | null;
};

export type AdminOrderDetailDto = Omit<
  OrderDetailDto,
  "bankAccounts" | "paymentId" | "productionSteps"
> & {
  userId: string;
  customerEmail: string | null;
  payment: {
    id: string;
    method: string;
    status: string;
    amount: number;
  } | null;
  slips: PaymentSlipDto[];
  statusHistory: OrderStatusHistoryDto[];
  metadata: Record<string, unknown> | null;
  placedByUserId: string | null;
  placedByName: string | null;
};

export type CheckoutInput = {
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  district?: string;
  province?: string;
  postalCode?: string;
  note?: string;
  paymentMethod?: "bank_transfer" | "wallet" | "credit";
  fulfillment?: "pickup" | "deliver";
  affiliateCode?: string;
  itemIds?: string[];
};

export type CheckoutResult = {
  orderId: string;
  orderNumber: string;
  grandTotal: number;
  paymentId: string;
  bankAccounts: Array<{
    bank: string;
    account_no: string;
    account_name: string;
  }>;
  peakPay: PeakPayDto | null;
};
