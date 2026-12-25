import { api } from '../../shared/api';

export {
  PRODUCT_MAPPING_STATES,
  PRODUCT_SORT_FIELDS,
  PRODUCT_SORT_ORDERS,
  PRODUCT_STATUSES,
} from '@sanchuang-dev/benefit-contracts';
export type {
  CatalogProduct,
  CatalogProductListItem,
  ProductMappingState,
  ProductMappingSummary,
  ProductSortField,
  ProductSortOrder,
  ProductStatus,
  SupplierCatalogProduct,
  SupplierCatalogResponse,
  SupplierFilterOption,
  SupplierProductDetail,
} from '@sanchuang-dev/benefit-contracts';
export type {
  ProductListParams,
  ProductListResponse,
  ProductStatusChange,
  ProductWriteInput,
} from '@sanchuang-dev/benefit-api-client';

export const {
  fetchProducts,
  fetchProduct,
  fetchSupplierProducts,
  fetchSupplierProduct,
  createProduct,
  updateProduct,
  setProductStatus,
} = api;
