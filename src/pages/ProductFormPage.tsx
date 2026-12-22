import { useParams } from 'react-router-dom'
import { PageHeader } from '../components/ui/States'
import { ProductForm } from '../components/products/ProductForm'

export function ProductFormPage() {
  const { id } = useParams()

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title={id ? 'Edit product' : 'New product'}
        description={
          id
            ? 'Update product details, flags and imagery. Changes appear on the live storefront.'
            : 'Create a product in an active category, then upload its images.'
        }
      />
      <ProductForm productId={id} />
    </>
  )
}
