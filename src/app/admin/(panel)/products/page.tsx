import type { Metadata } from 'next';
import { PageHead, Panel, Pill } from '@/components/admin/ui';
import { requireSession } from '@/lib/auth/session';
import { products } from '@/lib/products';

export const metadata: Metadata = { title: 'Products' };

/** Read only: the products are defined in config/products.ts, which is also what the website shows. */
export default async function AdminProductsPage() {
  await requireSession('owner');
  const onSale = products.filter((product) => product.onSale).length;
  const comingSoon = products.filter((product) => product.comingSoon).length;
  const retired = products.length - onSale - comingSoon;

  return (
    <>
      <PageHead
        title="Products"
        intro={`${onSale} on sale${comingSoon ? `, ${comingSoon} coming soon` : ''}${retired ? `, ${retired} retired` : ''}. The website shows the products on sale and coming soon.`}
      />

      <div className="c-admin-columns" data-layout="detail">
        <div className="c-admin-table">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Finish</th>
                <th>Warranty</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td data-cell="title">
                    {product.name}
                    <small>{product.id}</small>
                  </td>
                  <td data-label="Finish">{product.finish}</td>
                  <td data-label="Warranty">
                    {product.warrantyYears === null
                      ? 'Not set'
                      : `${product.warrantyYears} ${product.warrantyYears === 1 ? 'year' : 'years'}`}
                  </td>
                  <td data-cell="status">
                    <Pill tone={product.onSale ? 'success' : 'muted'}>
                      {product.onSale ? 'On sale' : product.comingSoon ? 'Coming soon' : 'Retired'}
                    </Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Panel title="Changing a product">
          <p>
            Products, their warranty length and their website text are part of the site&apos;s code, so a change is made
            by your developer and goes live with the next deploy.
          </p>
          <p>
            Warranty cards already issued keep the product name and warranty they were sold with. A product that is no
            longer sold is retired, never deleted, so its past sales still show it.
          </p>
        </Panel>
      </div>
    </>
  );
}
