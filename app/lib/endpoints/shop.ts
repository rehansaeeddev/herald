/**
 * Shop API — one definition of the /shop response, mirroring ShopController@show
 * (backend app/Http/Controllers/Herald/ShopController.php). Three pages used to
 * guess this endpoint three different ways; they now share `Shop` + getShop().
 */
import { api } from '../api';

export interface Shop {
    domain: string;
    name: string | null;
    currency: string | null;
    scopes: string | null;
    installed_at: string | null;
}

/** GET /shop — the shop the current session token belongs to. */
export function getShop(): Promise<Shop> {
    return api.get<{ shop: Shop }>('/shop').then((r) => r.shop);
}
