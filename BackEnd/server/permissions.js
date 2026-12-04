// Szerepkör -> jogosultságok.
// Ami nincs felsorolva, az tiltott.

// Az összes létező jogosultság egy helyen. Az admin és a menedzser mindet megkapja,
// így egy új jog felvételekor nem lehet véletlenül kihagyni az adminból.
const ALL_PERMISSIONS = [
  // Készlet (a termékkészlet és a raktárkészlet ugyanaz)
  'stock_view',
  // Vásárlók
  'customer_data_view',
  'customer_data_create',
  // Vásárlói megrendelések
  'customer_order_view',
  'customer_order_create',
  'pending_orders_view', // kiadásra váró megrendelések
  // Raktárműveletek
  'goods_receipt_create',
  'goods_issue_create',
  'goods_movement_create',
  // Törzsadatok
  'product_list_edit',
  'product_type_list_edit',
  // Beszerzés
  'product_order_to_warehouse', // rendelhető termékek megtekintése + rendelés
  // Felhasználók
  'user_view',
  'user_register',
  'user_edit',
  'user_delete',
  // Napló, statisztika
  'activity_log_view',
  'statistics_manage',
]

export const ROLE_PERMISSIONS = {
  guest: [
    'stock_view',
    'customer_data_view',
    'customer_data_create',
    'customer_order_view',
    'customer_order_create',
  ],
  warehouse: [
    'stock_view',
    'customer_order_view',
    'pending_orders_view',
    'goods_receipt_create',
    'goods_issue_create',
    'goods_movement_create',
  ],
  // A menedzser ugyanazokkal a jogokkal rendelkezik, mint az admin
  manager: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
}

// Igaz, ha a szerepkör rendelkezik a jogosultsággal.
// Ismeretlen szerepkörre mindig hamis.
export function hasPermission(role, permission) {
  return (ROLE_PERMISSIONS[role] ?? []).includes(permission)
}
