import type { IndexedProduct } from '@/server/widget/suggestions/productIndex';
import { makeProduct } from './fixtures';

interface CatalogRow {
  id: string;
  title: string;
  productType: string;
  tags: string[];
  vendor: string;
  updatedAt: string;
}

const row = (id: number, title: string, productType: string, tags: string[], vendor: string): CatalogRow => ({
  id: String(id),
  title,
  productType,
  tags,
  vendor,
  updatedAt: `2026-03-${String(id).padStart(2, '0')}T00:00:00.000Z`,
});

const ROWS: CatalogRow[] = [
  row(1, 'Son lì Velvet 01', 'Son môi', ['son lì', 'lâu trôi'], 'Velvet'),
  row(2, 'Son lì Velvet 02', 'Son môi', ['son lì', 'lâu trôi'], 'Velvet'),
  row(3, 'Son lì Velvet 03', 'Son môi', ['son lì', 'lâu trôi'], 'Velvet'),
  row(4, 'Son lì Matte Rouge 05', 'Son môi', ['son lì'], 'Rouge'),
  row(5, 'Son kem Silk 01', 'Son môi', ['son kem'], 'Silk'),
  row(6, 'Son kem Silk 02', 'Son môi', ['son kem'], 'Silk'),
  row(7, 'Son dưỡng môi Cherry', 'Chăm sóc môi', ['dưỡng môi'], 'Cherry'),
  row(8, 'Kem chống nắng Sunsilk SPF50', 'Chống nắng', ['kem chống nắng', 'da dầu'], 'Sunsilk'),
  row(9, 'Kem chống nắng Anessa cho da dầu', 'Chống nắng', ['kem chống nắng', 'da dầu'], 'Anessa'),
  row(10, 'Kem chống nắng khoáng cho da nhạy cảm', 'Chống nắng', ['kem chống nắng'], 'Mineral'),
  row(11, 'Gel rửa mặt cho da dầu', 'Sữa rửa mặt', ['da dầu'], 'Hydra'),
  row(12, 'Sữa rửa mặt dịu nhẹ', 'Sữa rửa mặt', ['da khô'], 'Hydra'),
  row(13, 'Kem dưỡng ẩm ban đêm', 'Dưỡng da', ['kem dưỡng'], 'Aqua'),
  row(14, 'Kem dưỡng da cấp nước', 'Dưỡng da', ['kem dưỡng'], 'Aqua'),
  row(15, 'Kem nền Cushion', 'Trang điểm mặt', ['kem nền'], 'Silk'),
  row(16, 'Phấn phủ kiềm dầu', 'Trang điểm mặt', ['phấn phủ'], 'Silk'),
  row(17, 'Mặt nạ đất sét cho da dầu', 'Mặt nạ', ['da dầu'], 'Clay'),
  row(18, 'Toner dịu da', 'Dưỡng da', ['toner'], 'Aqua'),
  row(19, 'Áo khoác gió Urban nam', 'Áo khoác', ['áo khoác gió'], 'Urban'),
  row(20, 'Áo khoác gió Light nữ', 'Áo khoác', ['áo khoác gió'], 'Light'),
  row(21, 'Áo khoác dạ Winter', 'Áo khoác', ['áo khoác dạ'], 'Winter'),
  row(22, 'Áo thun nam cổ tròn Basic', 'Áo thun', ['áo thun nam'], 'Basic'),
  row(23, 'Áo thun nam cổ tròn Premium', 'Áo thun', ['áo thun nam'], 'Basic'),
  row(24, 'Áo thun nam cổ tim Basic', 'Áo thun', ['áo thun nam'], 'Basic'),
  row(25, 'Áo thun nam cổ tim Premium', 'Áo thun', ['áo thun nam'], 'Basic'),
  row(26, 'Áo thun nữ Oversize', 'Áo thun', ['áo thun nữ'], 'Basic'),
  row(27, 'Áo sơ mi trắng công sở', 'Áo sơ mi', ['áo sơ mi'], 'Office'),
  row(28, 'Quần jean ống rộng', 'Quần', ['quần jean'], 'Denim'),
  row(29, 'Quần legging gym', 'Quần', ['legging'], 'Fit'),
  row(30, 'Bao tay len', 'Phụ kiện', ['bao tay'], 'Wool'),
  row(31, 'Mũ lưỡi trai', 'Phụ kiện', ['mũ'], 'Cap'),
];

export function makeCatalog(): IndexedProduct[] {
  return ROWS.map(({ id, title, productType, tags, vendor, updatedAt }) => makeProduct(id, title, { productType, tags, vendor, updatedAt }));
}

export const ARTICLE_SON_LI = {
  title: 'Son lì cho mùa hanh khô',
  bodyHtml: '<p>Mùa hanh khô, môi dễ nứt. Chọn son lì có dưỡng sẽ giúp môi mềm.</p><p>Son lì Velvet lâu trôi.</p>',
};

export const ARTICLE_KEM_CHONG_NANG = {
  title: 'Kem chống nắng cho da dầu',
  bodyHtml: '<p>Da dầu cần kem chống nắng kiềm dầu, không bết dính.</p>',
};

export const ARTICLE_AO_THUN = {
  title: 'Cách chọn áo thun nam cổ tròn',
  bodyHtml: '<p>Áo thun nam cổ tròn dễ phối đồ. Áo thun nam cổ tim hợp người mặt dài.</p>',
};

export const ARTICLE_AO_KHOAC = {
  title: 'áo khoác',
  bodyHtml: '',
};
