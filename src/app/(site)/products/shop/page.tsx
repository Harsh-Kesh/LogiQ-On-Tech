import PageHero from '@/components/site/PageHero';
import ShopBrowser from '@/components/store/ShopBrowser';

export default function ShopHubPage() {
  return (
    <div>
      <PageHero
        eyebrow="Shop"
        title="Shop all"
        highlight="products"
        lede="Every orderable product across every category, in one place. Search, filter and check out directly. Prices in AUD, excluding GST."
        crumbs={[{ label: 'Products', href: '/products' }, { label: 'Shop' }]}
      />
      <ShopBrowser />
    </div>
  );
}
