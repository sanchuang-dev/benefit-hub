import type { FulfillmentMode } from '@sanchuang-dev/benefit-contracts';

export const FULFILLMENT_MODE_LABELS: Record<FulfillmentMode, string> = {
  A: '领取链接',
  B: '直充发券',
  C: '公众号礼包券',
  D: '金额权益派发',
};

export function fulfillmentModeLabel(mode: FulfillmentMode | null | undefined): string {
  return mode ? FULFILLMENT_MODE_LABELS[mode] : '未设置';
}

export function fulfillmentModeDisplay(mode: FulfillmentMode | null | undefined): string {
  return mode ? `${fulfillmentModeLabel(mode)}（${mode}）` : '未设置';
}
