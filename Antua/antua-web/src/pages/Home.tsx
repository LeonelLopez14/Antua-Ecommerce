import { PackageHero } from '../components/home/PackageHero'
import { QuickCategories } from '../components/home/QuickCategories'
import { PacksSection } from '../components/home/PacksSection'
import { FeaturedProducts } from '../components/home/FeaturedProducts'
import { IngredientsBanner } from '../components/home/IngredientsBanner'
import { usePageMeta } from '../hooks/usePageMeta'

export default function Home() {
  usePageMeta('Galletas caseras')
  return (
    <>
      <PackageHero />
      <QuickCategories />
      <PacksSection />
      <FeaturedProducts />
      <IngredientsBanner />
    </>
  )
}
