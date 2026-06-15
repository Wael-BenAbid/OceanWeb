import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { doc, Timestamp, updateDoc } from 'firebase/firestore';
import { formatCurrency, formatDate } from '../../shared/constants';
import { useFirestore } from '../hooks/useFirestore';
import { db } from '../lib/firebase';
import { cn } from '@/lib/utils';

interface OrderItem {
  item_id?: string;
  id?: string;
  name: string;
  quantity: number;
  notes?: string;
  unit_price?: number;
}

interface TableOrder {
  id: string;
  table_number?: string;
  tableNumber?: string | number;
  server_id?: string;
  server_name?: string;
  status?: string;
  items?: OrderItem[];
  created_at?: unknown;
  updated_at?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  total_price?: number;
}

const normalizeStatus = (status?: string) => (status || 'pending').toLowerCase();

const getTimestampMillis = (value?: unknown) => {
  if (!value) {
    return 0;
  }

  if (typeof value === 'object' && value !== null) {
    const timestamp = value as { toDate?: () => Date; seconds?: number };

    if (typeof timestamp.toDate === 'function') {
      return timestamp.toDate().getTime();
    }

    if (typeof timestamp.seconds === 'number') {
      return timestamp.seconds * 1000;
    }
  }

  const millis = new Date(String(value)).getTime();
  return Number.isFinite(millis) ? millis : 0;
};

const formatOrderDate = (value?: unknown) => {
  const millis = getTimestampMillis(value);
  return millis > 0 ? formatDate(new Date(millis)) : '';
};

const getTableLabel = (order: TableOrder) => {
  if (typeof order.table_number === 'string' && order.table_number.trim()) {
    return order.table_number;
  }

  if (order.tableNumber !== undefined && order.tableNumber !== null) {
    return String(order.tableNumber);
  }

  return '—';
};

const STATUS_META: Record<string, { label: string; badge: string; action?: { label: string; status: string; className: string } }> = {
  pending: {
    label: 'En attente',
    badge: 'border-amber-200 bg-amber-50 text-amber-900',
    action: { label: 'Préparer', status: 'preparing', className: 'bg-ocean text-white hover:bg-ocean/90' },
  },
  preparing: {
    label: 'En préparation',
    badge: 'border-orange-200 bg-orange-50 text-orange-900',
    action: { label: 'Prêt', status: 'ready', className: 'bg-blue-700 text-white hover:bg-blue-800' },
  },
  ready: {
    label: 'Prêt à servir',
    badge: 'border-blue-200 bg-blue-50 text-blue-900',
    action: { label: 'Payée', status: 'paid', className: 'bg-green-600 text-white hover:bg-green-700' },
  },
  paid: {
    label: 'Payée',
    badge: 'border-green-200 bg-green-50 text-green-900',
  },
  completed: {
    label: 'Payée',
    badge: 'border-green-200 bg-green-50 text-green-900',
  },
  cancelled: {
    label: 'Annulée',
    badge: 'border-slate-200 bg-slate-50 text-slate-600',
  },
};

export default function KitchenOrders() {
  const { subscribe } = useFirestore();
  const [orders, setOrders] = useState<TableOrder[]>([]);

  useEffect(() => {
    const unsub = subscribe<TableOrder>('table_orders', (data) => setOrders((data || []).filter(Boolean)));
    return () => unsub?.();
  }, [subscribe]);

  const activeOrders = useMemo(() => {
    return [...orders]
      .filter((order) => !['paid', 'completed', 'cancelled'].includes(normalizeStatus(order.status)))
      .sort((left, right) => {
        const leftTime = getTimestampMillis(left.created_at ?? left.createdAt);
        const rightTime = getTimestampMillis(right.created_at ?? right.createdAt);
        return leftTime - rightTime;
      });
  }, [orders]);

  const setStatus = async (orderId: string, status: string) => {
    try {
      await updateDoc(doc(db, 'table_orders', orderId), {
        status,
        updated_at: Timestamp.now(),
      });
    } catch (error) {
      console.error('Failed to update order status', error);
      window.alert('Erreur lors de la mise à jour du statut');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-3xl font-serif tracking-tight">Commandes Cuisine</h2>
        <p className="text-[11px] uppercase tracking-[0.35em] opacity-50 font-bold">
          Suivi temps réel des tickets de préparation
        </p>
      </div>

      {activeOrders.length === 0 && (
        <div className="rounded-sm border border-black/5 bg-white p-6">
          <p className="opacity-60">Aucune commande active pour le moment.</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {activeOrders.map((order) => {
          const status = normalizeStatus(order.status);
          const statusMeta = STATUS_META[status] || STATUS_META.pending;
          const nextAction = statusMeta.action;
          const items = (order.items || []).filter((item) => item?.name?.trim());
          const totalPrice = Number(order.total_price || 0);

          return (
            <div key={order.id} className="rounded-sm border border-black/5 bg-white p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Table</div>
                  <div className="text-xl font-bold text-slate-900">{getTableLabel(order)}</div>
                  <div className="mt-1 text-sm text-muted-foreground">{order.server_name || 'Serveur inconnu'}</div>
                </div>

                <div className="text-right">
                  <div className={cn('inline-flex rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.25em] font-bold', statusMeta.badge)}>
                    {statusMeta.label}
                  </div>
                  <div className="mt-2 text-[10px] opacity-60">
                    {formatOrderDate(order.created_at ?? order.createdAt)}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-ocean">
                    {formatCurrency(totalPrice)}
                  </div>
                </div>
              </div>

              <div className="mb-3 space-y-2">
                {items.length > 0 ? (
                  items.map((item, index) => (
                    <div key={`${order.id}-${item.item_id || item.id || index}`} className="rounded-sm border border-black/5 bg-slate-50/60 p-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900">
                            {item.name}{' '}
                            <span className="text-sm opacity-60">x{Number(item.quantity || 0)}</span>
                          </div>
                          {item.notes && <div className="text-xs opacity-50">{item.notes}</div>}
                        </div>
                        <div className="text-right text-xs font-semibold text-ocean">
                          {formatCurrency(Number(item.unit_price || 0))}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-sm opacity-50">Aucun détail de commande.</div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2">
                  {nextAction && (
                    <button
                      type="button"
                      onClick={() => setStatus(order.id, nextAction.status)}
                      className={cn(
                        'rounded-sm px-3 py-2 text-sm font-medium transition-colors',
                        nextAction.className
                      )}
                    >
                      {nextAction.label}
                    </button>
                  )}
                </div>
                <div className="text-xs opacity-50">#{order.id}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
