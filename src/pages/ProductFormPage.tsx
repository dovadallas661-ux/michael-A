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
            ? 'Update the product name, image, category and storefront placement.'
            : 'Upload an image, enter the product name, assign a category and choose where it appears.'
        }
      />
      <ProductForm productId={id} />
    </>
  )
}
