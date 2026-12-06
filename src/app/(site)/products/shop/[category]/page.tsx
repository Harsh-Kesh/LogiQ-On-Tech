import PageHero from '@/components/site/PageHero';
import ShopBrowser from '@/components/store/ShopBrowser';
import { loadCategories } from '@/lib/categories';

export const dynamic = 'force-dynamic';

export default async function ShopCategoryPage({ params }: { params: { category: string } }) {
  const slug = decodeURIComponent(params.category);
  const known = await loadCategories()
    .then((all) => all.find((c) => c.slug === slug))
    .catch(() => undefined);
  const title = known?.name || slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div>
      <PageHero
        eyebrow="Shop"
        title={title}
        lede="Browse, compare and order directly. Prices are shown in AUD, excluding GST."
        crumbs={[
          { label: 'Products', href: '/products' },
          { label: 'Shop', href: '/products/shop' },
          { label: title },
        ]}
      />
      <ShopBrowser category={slug} searchPlaceholder={`Search ${title.toLowerCase()}…`} />
    </div>
  );
}
