import { useState } from 'react';
import { deleteProduct, listAllProducts } from '../../api/admin.ts';
import { listCategories } from '../../api/catalog.ts';
import type { AdminProduct } from '../../api/types.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { DataTable } from '../../components/DataTable.tsx';
import type { Column } from '../../components/DataTable.tsx';
import { cx } from '../../components/cx.ts';
import { Icon } from '../../components/Icon.tsx';
import { Pill } from '../../components/Pill.tsx';
import { ProductDialog } from '../../components/ProductDialog.tsx';
import ui from '../../components/ui.module.css';
import { formatMoney } from '../../format.ts';
import { useResource } from '../../hooks/useResource.ts';
import { LOW_STOCK } from '../../money.ts';
import styles from './admin.module.css';

export function ProductsTab() {
  const products = useResource('admin:products', listAllProducts, { keepPrevious: true });
  const departments = useResource('categories', listCategories).data ?? [];
  /** The product in the dialog, or 'new'; null when the dialog is closed. */
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);

  const columns: Column<AdminProduct>[] = [
    {
      header: 'Product',
      cell: (product) => (
        <span className={styles.product}>
          {product.image ? <img src={product.image} alt="" /> : <span className={styles.photo} />}
          {product.name}
        </span>
      ),
    },
    { header: 'Department', cell: (product) => departments.find((department) => department.id === product.categoryId)?.name ?? '' },
    { header: 'Price', align: 'right', cell: (product) => <b>{formatMoney(product.priceCents)}</b> },
    {
      header: 'Stock',
      align: 'right',
      cell: (product) => (product.stock === 0 ? <Pill tone="danger">Sold out</Pill> : product.stock < LOW_STOCK ? <Pill tone="warn">{`${product.stock} left`}</Pill> : product.stock),
    },
    {
      header: 'Status',
      cell: (product) => (
        <Pill tone={product.active ? 'ok' : 'neutral'} dot>
          {product.active ? 'Active' : 'Hidden'}
        </Pill>
      ),
    },
    {
      header: 'Actions',
      actions: true,
      cell: (product) => (
        <span>
          <button type="button" className={cx(ui.btn, ui.sm)} aria-label={`Edit ${product.name}`} onClick={() => setEditing(product)}>
            <Icon name="pencil" size={16} />
            Edit
          </button>
          <button type="button" className={cx(ui.btn, ui.sm, ui.ghost, ui.danger, ui.iconOnly)} aria-label={`Delete ${product.name}`} onClick={() => setDeleting(product)}>
            <Icon name="trash" size={16} />
          </button>
        </span>
      ),
    },
  ];

  return (
    <>
      <div className={cx(ui.row, ui.between, ui.wrapRow)} style={{ marginBottom: 16 }}>
        <p className={ui.muted}>A hidden product stays in old orders and leaves the shop.</p>
        <button type="button" className={cx(ui.btn, ui.primary)} onClick={() => setEditing('new')}>
          <Icon name="plus" />
          New product
        </button>
      </div>
      {products.error && <p role="alert">The products could not be loaded.</p>}
      {products.data && <DataTable label="Products" columns={columns} rows={products.data} rowKey={(product) => product.id} />}

      {editing && (
        <ProductDialog
          product={editing === 'new' ? null : editing}
          departments={departments}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            products.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this product?"
          confirmLabel="Delete product"
          icon="trash"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const { id } = deleting;
            setDeleting(null);
            void deleteProduct(id).then(products.reload, products.reload);
          }}
        >
          {`${deleting.name} leaves the shop for good. Orders that have it keep their copy.`}
        </ConfirmDialog>
      )}
    </>
  );
}
