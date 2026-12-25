import { api } from '../../shared/api';

export type {
  APrepaidOperatorResult,
  OrderGrantRequest,
  OrderListParams,
} from '@sanchuang-dev/benefit-api-client';

export const {
  fetchOrders,
  fetchOrderDetail,
  reissueDirectTopup,
  dispatchDOrder,
  recoverDOrder,
  grantAPrepaidOrder,
  recoverAPrepaidOrder,
} = api;
