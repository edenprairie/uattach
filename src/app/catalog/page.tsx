import { getProducts } from '@/app/actions';
import { CatalogReader } from '@/components/CatalogReader';

export default async function CatalogPage() {
    return <main className="catalog-page"><CatalogReader products={await getProducts()} /></main>;
}
