import { useQuery } from '@tanstack/react-query';

import { getConnection } from '../endpoints/connection';

/** The WhatsApp connection. ONE shared ['connection'] cache across pages. */
export function useConnectionStatus() {
    return useQuery({ queryKey: ['connection'], queryFn: () => getConnection() });
}
