-- =============================================================================
-- SQL Seed: Mamiku JimsHoney (src/data/products.js -> Supabase)
-- Cocok dengan skema:
--   kategori        : id_kategori (PK), nama_kategori, slug
--   barang          : kd_brg (PK, varchar), id_kategori (FK), nama_brg, harga,
--                     harga_promo, deskripsi, gambar_utama,
--                     status_stok ('ready'/'preorder'/'habis'), is_aktif (boolean)
--   varian_barang   : id_varian (PK), kd_brg (FK), nama_warna, stok, gambar
--   pengaturan_toko : id (default 1), nama_toko, no_wa_admin, tagline,
--                     teks_banner, instagram_url
--
-- Copy-paste ke Supabase Dashboard -> SQL Editor lalu klik Run.
-- Catatan:
-- - Seluruh 17 produk dari src/data/products.js memakai kd_brg unik JH001..JH017
--   (termasuk Bitsy Bag = JH008 dan Maya Bag = JH009 yang sebelumnya id ganda).
-- - Pada tabel barang: harga = harga normal, harga_promo = harga diskon
--   (NULL jika tidak sedang promo).
-- =============================================================================

BEGIN;

-- 1. Seed tabel kategori (jika belum ada)
INSERT INTO public.kategori (nama_kategori, slug)
VALUES
  ('Tas', 'tas'),
  ('Dompet', 'dompet'),
  ('Jam Tangan', 'jam')
ON CONFLICT (slug) DO NOTHING;

-- 2. Seed tabel pengaturan_toko (id = 1)
INSERT INTO public.pengaturan_toko (
  id,
  nama_toko,
  no_wa_admin,
  tagline,
  teks_banner,
  instagram_url
)
VALUES (
  1,
  'Mamiku JimsHoney',
  '6282330313865',
  'Authorized Reseller Resmi',
  'Dapatkan koleksi tas, dompet, dan jam tangan JimsHoney original 100% resmi. Harga terbaik, pengiriman cepat, garansi fisik.',
  'https://instagram.com/mamiku.jimshoney'
)
ON CONFLICT (id) DO NOTHING;

-- 3. Insert 17 produk ke tabel barang dengan kd_brg unik (JH001 - JH017)
WITH data_barang (
  kd_brg,
  kategori_slug,
  nama_brg,
  harga,
  harga_promo,
  deskripsi,
  gambar_utama,
  status_stok,
  is_aktif
) AS (
  VALUES
    -- === TAS ===
    (
      'JH001',
      'tas',
      'Carla Bag',
      164000,
      155000,
      'Tas tote elegan dengan bahan canvas premium yang lembut dan tahan lama. Desain minimalis yang cocok untuk aktivitas sehari-hari maupun acara santai bersama teman.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH002',
      'tas',
      'Zilla Bag',
      162000,
      145000,
      'Sling bag minimalis modern dengan tali adjustable yang ergonomis dan nyaman di bahu. Ringan dan praktis, sempurna untuk menemani gaya hidup aktif Anda sehari-hari.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH003',
      'tas',
      'Wilhow Bag',
      125000,
      NULL,
      'Tas tote berkapasitas besar dengan kompartemen terorganisir yang memudahkan Anda menyimpan laptop, dokumen, dan kebutuhan belanja. Material premium yang tetap tampak profesional sepanjang hari.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH004',
      'tas',
      'Elea Bag',
      200000,
      189000,
      'Bucket bag trendi dengan tali serut yang memudahkan akses dan menjaga barang tetap aman. Desain modis yang cocok dipadukan dengan berbagai outfit casual maupun semi-formal.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH005',
      'tas',
      'Renatta Bag',
      175000,
      NULL,
      'Bucket bag stylish yang menghadirkan kesan kasual namun tetap chic dan berkelas. Pilihan warnanya yang timeless membuatnya mudah dipadukan dengan berbagai pilihan busana sehari-hari.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH006',
      'tas',
      'Loretta Bag',
      175000,
      NULL,
      'Bucket bag dengan desain simpel elegan yang memancarkan keanggunan tanpa terkesan berlebihan. Pilihan sempurna bagi wanita modern yang menghargai keindahan dalam kesederhanaan.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH007',
      'tas',
      'Shelly Bag',
      175000,
      NULL,
      'Bucket bag multifungsi yang kekinian, hadir dengan ruang penyimpanan yang terorganisir untuk menyimpan semua kebutuhan harian Anda. Tampilan trendy yang cocok untuk berbagai kesempatan.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH008',
      'tas',
      'Bitsy Bag',
      155000,
      NULL,
      'Bucket bag kompak yang pas untuk daily use, muat semua keperluan esensial tanpa terasa berat. Desain mungil yang menggemaskan namun tetap fungsional untuk menemani hari-hari sibuk Anda.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH009',
      'tas',
      'Maya Bag',
      152000,
      145000,
      'Bucket bag feminin dengan siluet yang anggun dan elegan. Hadir dalam tampilan yang fresh dan memesona, cocok untuk melengkapi outfit harian Anda dengan sentuhan gaya yang khas.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH010',
      'tas',
      'Julia Bag',
      175000,
      NULL,
      'Bucket bag dengan karakter yang kuat dan penuh pesona, cocok untuk wanita yang percaya diri. Desain stylish yang mampu menjadi statement piece dalam setiap penampilan Anda.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH011',
      'tas',
      'Lula Mini Bag',
      80000,
      NULL,
      'Mini bag mungil yang menggemaskan dengan kapasitas yang lebih besar dari tampilannya. Pilihan sempurna untuk acara santai, hang out, atau sekedar jalan-jalan ringan bersama teman.',
      NULL,
      'ready',
      TRUE
    ),

    -- === DOMPET ===
    (
      'JH012',
      'dompet',
      'Lala Wallet',
      185000,
      145000,
      'Dompet panjang wanita dengan banyak slot kartu, terbuat dari bahan sintetis berkualitas tinggi.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH013',
      'dompet',
      'Velvet Wallet',
      150000,
      115000,
      'Dompet mini dengan resleting yang praktis, muat kartu dan uang kertas.',
      NULL,
      'preorder',
      TRUE
    ),

    -- === JAM TANGAN ===
    (
      'JH014',
      'jam',
      'JimsHoney Luna Watch',
      520000,
      425000,
      'Jam tangan analog elegan dengan dial gold dan tali mesh stainless steel.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH015',
      'jam',
      'JimsHoney Stella Timepiece',
      475000,
      385000,
      'Jam tangan fashion dengan tali kulit premium, tampil mewah untuk berbagai acara.',
      NULL,
      'preorder',
      TRUE
    ),
    (
      'JH016',
      'jam',
      'JimsHoney Noir Chrono',
      565000,
      465000,
      'Chronograph watch dengan desain sporty-elegant, water resistant 30M.',
      NULL,
      'ready',
      TRUE
    ),
    (
      'JH017',
      'jam',
      'JimsHoney Rose Gold Edition',
      545000,
      445000,
      'Jam tangan rose gold limited edition dengan kristal Swarovski pada bezel.',
      NULL,
      'preorder',
      TRUE
    )
)
INSERT INTO public.barang (
  kd_brg,
  id_kategori,
  nama_brg,
  harga,
  harga_promo,
  deskripsi,
  gambar_utama,
  status_stok,
  is_aktif
)
SELECT
  d.kd_brg,
  k.id_kategori,
  d.nama_brg,
  d.harga,
  d.harga_promo,
  d.deskripsi,
  d.gambar_utama,
  d.status_stok,
  d.is_aktif
FROM data_barang d
JOIN public.kategori k ON LOWER(k.slug) = d.kategori_slug
ON CONFLICT (kd_brg) DO NOTHING;

-- 4. Insert seluruh varian warna ke tabel varian_barang
WITH data_varian (kd_brg, nama_warna, stok, gambar) AS (
  VALUES
    -- JH001: Carla Bag (stok awal 15)
    ('JH001', 'Camel', 15, NULL),
    ('JH001', 'Black', 15, NULL),
    ('JH001', 'White', 15, NULL),
    ('JH001', 'Khaki', 15, NULL),

    -- JH002: Zilla Bag (stok awal 22)
    ('JH002', 'White', 22, NULL),
    ('JH002', 'Cream', 22, NULL),
    ('JH002', 'Khaki', 22, NULL),
    ('JH002', 'Mocca', 22, NULL),
    ('JH002', 'Dark Khaki', 22, NULL),
    ('JH002', 'Black', 22, NULL),

    -- JH003: Wilhow Bag (stok awal 8)
    ('JH003', 'Green', 8, NULL),
    ('JH003', 'White', 8, NULL),
    ('JH003', 'Brown White', 8, NULL),
    ('JH003', 'Tan', 8, NULL),

    -- JH004: Elea Bag (stok awal 19)
    ('JH004', 'Pink', 19, NULL),
    ('JH004', 'Brown', 19, NULL),
    ('JH004', 'Black', 19, NULL),
    ('JH004', 'Mocca', 19, NULL),
    ('JH004', 'Green', 19, NULL),

    -- JH005: Renatta Bag (stok awal 19)
    ('JH005', 'Black', 19, NULL),

    -- JH006: Loretta Bag (stok awal 19)
    ('JH006', 'Black', 19, NULL),

    -- JH007: Shelly Bag (stok awal 19)
    ('JH007', 'Black', 19, NULL),

    -- JH008: Bitsy Bag (stok awal 19)
    ('JH008', 'Black', 19, NULL),

    -- JH009: Maya Bag (stok awal 19)
    ('JH009', 'Black', 19, NULL),

    -- JH010: Julia Bag (stok awal 19)
    ('JH010', 'Black', 19, NULL),

    -- JH011: Lula Mini Bag (stok awal 19)
    ('JH011', 'Black', 19, NULL),

    -- JH012: Lala Wallet (stok awal 45)
    ('JH012', 'Gold', 45, NULL),
    ('JH012', 'Black', 45, NULL),
    ('JH012', 'Beige', 45, NULL),

    -- JH013: Velvet Wallet (stok awal 38)
    ('JH013', 'Pink', 38, NULL),
    ('JH013', 'Brown', 38, NULL),
    ('JH013', 'Black', 38, NULL),
    ('JH013', 'Mocca', 38, NULL),
    ('JH013', 'Green', 38, NULL),

    -- JH014: JimsHoney Luna Watch (stok awal 12)
    ('JH014', 'Gold Mesh', 12, NULL),
    ('JH014', 'Black', 12, NULL),
    ('JH014', 'Silver', 12, NULL),

    -- JH015: JimsHoney Stella Timepiece (stok awal 9)
    ('JH015', 'Brown Leather', 9, NULL),
    ('JH015', 'Beige', 9, NULL),
    ('JH015', 'Dark Brown', 9, NULL),

    -- JH016: JimsHoney Noir Chrono (stok awal 6)
    ('JH016', 'Black', 6, NULL),
    ('JH016', 'Gold', 6, NULL),
    ('JH016', 'Charcoal', 6, NULL),

    -- JH017: JimsHoney Rose Gold Edition (stok awal 4)
    ('JH017', 'Rose Gold', 4, NULL),
    ('JH017', 'Bronze', 4, NULL),
    ('JH017', 'Ivory', 4, NULL)
)
INSERT INTO public.varian_barang (kd_brg, nama_warna, stok, gambar)
SELECT
  v.kd_brg,
  v.nama_warna,
  v.stok,
  v.gambar
FROM data_varian v
JOIN public.barang b ON b.kd_brg = v.kd_brg
WHERE NOT EXISTS (
  SELECT 1
  FROM public.varian_barang vb
  WHERE vb.kd_brg = v.kd_brg
    AND vb.nama_warna = v.nama_warna
);

COMMIT;
