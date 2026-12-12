import type { OrderStatus } from "@/types/api/orders";

export const ORDER_TRACK_STEPS = [
  { id: "placed", label: "สั่งซื้อแล้ว", hint: "ลูกค้าสั่งแล้ว" },
  { id: "sales_received", label: "เซลรับออเดอร์", hint: "ร้านรับออเดอร์แล้ว" },
  { id: "producing", label: "โรงงานกำลังผลิต", hint: "กำลังผลิตตามใบงาน" },
  { id: "produced", label: "ผลิตเสร็จ", hint: "พร้อมจัดส่ง" },
  { id: "shipping", label: "กำลังจัดส่ง", hint: "พัสดุออกจากร้านแล้ว" },
  { id: "delivered", label: "ส่งสำเร็จ", hint: "ลูกค้าได้รับสินค้า" },
] as const;

export type OrderTrackStepId = (typeof ORDER_TRACK_STEPS)[number]["id"];

export type OrderTrackInput = {
  status: OrderStatus;
  hasErpDeal?: boolean;
  soStatus?: string | null;
  jobStatuses?: string[];
  productionStepStatuses?: string[];
};

const DONE_JOB = new Set(["completed", "done"]);
const ACTIVE_JOB = new Set(["in_progress", "released", "planned"]);
const ACTIVE_STEP = new Set(["in_progress", "started", "queued"]);

function norm(value: string) {
  return value.trim().toLowerCase();
}

export function resolveOrderTrackIndex(input: OrderTrackInput): number {
  if (input.status === "cancelled") return -1;
  if (input.status === "completed") return 5;
  if (input.status === "shipped") return 4;

  const jobs = (input.jobStatuses ?? []).map(norm);
  const steps = (input.productionStepStatuses ?? []).map(norm);
  const so = norm(input.soStatus ?? "");

  const allJobsDone = jobs.length > 0 && jobs.every((s) => DONE_JOB.has(s));
  const allStepsDone = steps.length > 0 && steps.every((s) => DONE_JOB.has(s));
  const anyProducing =
    jobs.some((s) => ACTIVE_JOB.has(s) && !DONE_JOB.has(s)) ||
    steps.some((s) => ACTIVE_STEP.has(s)) ||
    so === "in_production";

  if (allJobsDone || allStepsDone || so === "partially_shipped") return 3;
  if (anyProducing || input.status === "confirmed") return 2;

  const salesReceived =
    Boolean(input.hasErpDeal) ||
    Boolean(so) ||
    input.status === "paid" ||
    input.status === "awaiting_payment_verification";
  if (salesReceived) return 1;
  return 0;
}

export function orderTrackLabel(index: number): string {
  if (index < 0) return "ยกเลิกแล้ว";
  return ORDER_TRACK_STEPS[index]?.label ?? "สั่งซื้อแล้ว";
}
