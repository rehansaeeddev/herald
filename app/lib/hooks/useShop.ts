import { useQuery } from '@tanstack/react-query';

import { getShop } from '../endpoints/shop';

/**
 * The current shop (currency, name, domain). ONE shared ['shop'] cache so a
 * currency change on one page is seen on every other — three per-page copies used
 * to mean three caches for the same data.
 */
export function useShop() {
    return useQuery({ queryKey: ['shop'], queryFn: () => getShop() });
}
