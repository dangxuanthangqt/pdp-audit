// Vietnamese words for the label KEYS the Rules view models return (rule-label-keys.ts), until the i18n plan moves them
// to messages/{vi,en}/rules.json (UI plan 261201-1558 phase 10; i18n §8 of page-phase-procedure.md). Plain module, no
// 'use client': server pages and components read these values. Rule values (configurations, patterns, codes, shared keys
// and columns) are never worded here: they are shown as written, in English. In a sub-folder on purpose: the view-model
// test (rule-standard-view-model.test.ts) forbids Vietnamese in the .ts files directly under rules-reports/.

import type { CatalogArea } from '@/lib/rules/catalog/catalog-schema';
import type { RuleChangeSource } from '@/lib/rules/history/write-rule-change-set';
import type { LegacyRuleCopyKey } from '@/lib/rules/legacy/legacy-rule-copies';
import type { RuleIssueSeverity } from '@/lib/rules/rule-issue';
import type { CoverInside, ProductTypeGroup } from '@/lib/rules/standard/schemas-product-type';
import type { PriceMethod } from '@/lib/rules/standard/schemas-product-type-price';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import type { TrackedOdooField } from '@/lib/odoo-values/tracked-odoo-fields';
import type { NameView } from '../product-type-detail-view-model';
import type { NullPriceLabelKey, PriceTableKind } from '../product-type-price-view-model';

export const PRODUCT_TYPE_GROUP_LABEL: Record<ProductTypeGroup, string> = {
  card: 'Thiệp',
  'sentiment-set': 'Sentiment set',
  floral: 'Hoa',
  sized: 'Có kích cỡ',
  'pack-bundle': 'Pack / bundle',
  'not-audited': 'Không audit',
  ungrouped: 'Chưa xếp nhóm',
};

export const AUDIT_FILTER_LABEL = { audited: 'Có audit', 'not-audited': 'Không audit' } as const;

export const PRICE_METHOD_LABEL: Record<PriceMethod, string> = {
  fixed: 'Giá cố định',
  variants: 'Theo biến thể',
  wreath_age: 'Wreath mới / cũ',
  nesting: 'Lồng nhau',
  peer_mode: 'Theo sản phẩm cùng loại',
  by_pack_size: 'Theo cỡ pack',
  by_variant_keyword: 'Theo từ khoá biến thể',
  pack: 'Theo pack',
};

export const COVER_INSIDE_LABEL: Record<CoverInside, string> = {
  auto: 'Tự xác định',
  exempt: 'Miễn',
  old_exempt: 'Miễn với SKU cũ', // TODO(Vi xác nhận)
  front: 'Chỉ mặt trước', // TODO(Vi xác nhận)
  required: 'Bắt buộc', // TODO(Vi xác nhận)
};

export const NULL_PRICE_LABEL: Record<NullPriceLabelKey, string> = { 'not-sold': 'Không bán bản này', unknown: 'Chưa xác nhận' };

export const PRICE_TABLE_LABEL: Record<PriceTableKind, string> = {
  prices: 'Giá',
  variants: 'Biến thể',
  wreath_age: 'Wreath mới / cũ',
  nesting: 'Lồng nhau',
  by_pack_size: 'Theo cỡ pack',
  fixed_by_pack_size: 'Giá cố định theo cỡ pack',
  by_variant_keyword: 'Theo từ khoá biến thể',
  packs: 'Các pack',
  card_bouquet_bundles: 'Bundle thiệp + hoa',
  title_variants: 'Biến thể theo tên',
};

export const NAME_KIND_LABEL: Record<NameView['kind'], string> = { patterns: 'Mẫu riêng', pattern_set: 'Bộ mẫu chung', pass_all: 'Không kiểm tên' };

export const CATALOG_AREA_LABEL: Record<CatalogArea, string> = {
  'pre-check': 'Kiểm trước',
  price: 'Giá',
  name: 'Tên',
  description: 'Mô tả',
  season: 'Mùa vụ',
  image: 'Ảnh',
};

export const CATALOG_STATUS_LABEL = { active: 'Đang dùng', disabled: 'Tắt' } as const;
export const CATALOG_PARAM_INVALID_LABEL = 'Tham số sai';

export const ISSUE_SEVERITY_LABEL: Record<RuleIssueSeverity, string> = { error: 'Lỗi', warning: 'Cảnh báo', info: 'Thông tin' };

export const CHANGE_SOURCE_LABEL: Record<RuleChangeSource, string> = { 'python-sync': 'Đồng bộ từ file gốc', seed: 'Dữ liệu gốc', upgrade: 'Nâng cấp' };

export const ODOO_FIELD_LABEL: Record<TrackedOdooField, string> = {
  product_configuration: 'Cấu hình',
  recipient: 'Người nhận',
  occasion: 'Dịp',
  license_name: 'License',
  shopify_status: 'Trạng thái Shopify',
  sales_channels: 'Kênh bán',
  category: 'Danh mục',
  product_type: 'Loại sản phẩm',
};

/** What each Python copy holds (the old /rules page's wording, kept for the read-only "File quy tắc gốc" block). */
export const PYTHON_COPY_PURPOSE: Record<LegacyRuleCopyKey, string> = {
  retailPrices: 'Giá bán chuẩn theo configuration, kích thước, license',
  bundlePrices: 'Giá bundle / sentiment set',
  namingRules: 'Quy tắc đặt tên sản phẩm',
  descriptionRules: 'Quy tắc mô tả (Cover / Inside)',
  settings: 'Ngưỡng chung (SKU cũ, wreath mới)',
  recipientAliases: 'Tên gọi khác của người nhận',
  odooColumns: 'Cột trong file Odoo',
  seasons: 'Dịp, từ khóa collection, nguồn ngày lễ',
  collectionChildren: 'Bubble nhập tay khi chưa đọc được trang',
};

export const SHARED_UNIT_LABEL: Record<SharedUnitName, string> = {
  thresholds: 'Ngưỡng chung',
  'title-keywords': 'Từ khoá ca biên trong tên',
  naming: 'Đặt tên',
  spelling: 'Chính tả',
  recipients: 'Người nhận',
  'odoo-columns': 'Cột Odoo',
  seasons: 'Mùa vụ',
  'collection-children': 'Bubble nhập tay',
};

/** Hint beside a shared unit's title: the purpose of the Python copy it came from, where there is one. */
export const SHARED_UNIT_HINT: Partial<Record<SharedUnitName, string>> = {
  thresholds: PYTHON_COPY_PURPOSE.settings,
  naming: PYTHON_COPY_PURPOSE.namingRules,
  recipients: PYTHON_COPY_PURPOSE.recipientAliases,
  'odoo-columns': PYTHON_COPY_PURPOSE.odooColumns,
  seasons: PYTHON_COPY_PURPOSE.seasons,
  'collection-children': PYTHON_COPY_PURPOSE.collectionChildren,
};

/** The 4 tabs, in order (hrefs: rule-links.ts RULES_ROUTES). */
export const RULES_TAB_LABEL = { productTypes: 'Hồ sơ sản phẩm', catalog: 'Danh mục quy tắc', shared: 'Cấu hình chung', history: 'Lịch sử' } as const;
export type RulesTab = keyof typeof RULES_TAB_LABEL;

export const RULES_PAGE_TITLE = 'Quy tắc';
export const RULES_PAGE_DESCRIPTION = 'Quy tắc kiểm tra đang dùng, chỉ xem. Văn bản quy tắc giữ tiếng Anh.';

/** Titles of the stale / empty banners (their sentence is rulesImportBlock(code).message, one source). */
export const RULES_STALE_TITLE = 'Đang hiện quy tắc tốt gần nhất, kiểm tra tạm dừng';
export const RULES_EMPTY_TITLE = 'Chưa có quy tắc';
