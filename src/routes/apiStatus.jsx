import { cloneElement } from 'react';
import { API_CONFIG } from '@/api/config';
import { ApiPendingPage } from '@/features/auth/ApiPendingPage';

/** Keyed by the first path segment under /admin or /app. Remove an entry once that module is connected. */
const PENDING = {
  '/app': {
    products: ['Products', true], categories: ['Product categories', true], brands: ['Brands', true],
    barcodes: ['Barcodes', true], inventory: ['Inventory', true], sales: ['Sales', true], returns: ['Returns & refunds', true],
    purchases: ['Purchases', true], suppliers: ['Suppliers', true], customers: ['Customers', true], expenses: ['Expenses', true],
    branches: ['Branches', true], reports: ['Reports', true],
  },
  '/pos': { '': ['POS terminal', true] },
};

export function withApiStatus(routes) {
  if (API_CONFIG.useMock) return routes;
  return routes.map((route) => {
    const pending = PENDING[route.path];
    if (!pending) return route;
    return {
      ...route,
      children: route.children.map((child) => {
        const entry = pending[child.index ? '' : child.path.split('/')[0]];
        if (!entry) return child;
        const notice = <ApiPendingPage title={entry[0]} />;
        // Keep the permission gate around the notice
        return { ...child, element: child.element.props.perm ? cloneElement(child.element, {}, notice) : notice };
      }),
    };
  });
}
