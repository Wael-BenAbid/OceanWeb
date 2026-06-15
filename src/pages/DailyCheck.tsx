import * as React from 'react';
import { useState, useEffect } from 'react';
import { format, startOfToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { 
  CheckCircle2, 
  XCircle, 
  UserMinus, 
  Search,
  Clock,
  Phone,
  MapPin,
  Users
} from 'lucide-react';
import { useFirestore } from '../hooks/useFirestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { where } from 'firebase/firestore';

interface Reservation {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  adults: number;
  children: number;
  date: string;
  time: string;
  positionType: string;
  positionNumber?: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'absent';
  arrived?: boolean;
}

const normalizePhoneNumber = (value: string) => value.replace(/[\s\-().]/g, '');

export default function DailyCheck() {
  const { update, subscribe } = useFirestore();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const unsub = subscribe<Reservation>(
      'reservations', 
      (data) => setReservations(data),
      [where('date', '==', format(startOfToday(), 'yyyy-MM-dd'))]
    );
    return unsub;
  }, []);

  const handleArrive = async (id: string) => {
    await update('reservations', id, { status: 'confirmed' });
  };

  const handleAbsent = async (id: string) => {
    await update('reservations', id, { status: 'absent' });
  };

  const handleCancel = async (id: string) => {
    await update('reservations', id, { status: 'cancelled' });
  };

  const filtered = reservations.filter(r => 
    `${r.firstName} ${r.lastName}`.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: reservations.length,
    arrived: reservations.filter(r => r.status === 'confirmed').length,
    pending: reservations.filter(r => r.status === 'pending').length,
    absent: reservations.filter(r => r.status === 'absent').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-elegant">Arrivées du Jour</h2>
          <p className="text-slate-500 flex items-center gap-2 mt-1">
            {format(startOfToday(), 'EEEE d MMMM yyyy', { locale: fr })}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 rounded-lg border border-green-100">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-xs font-bold text-green-700">{stats.arrived} Confirmés</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 rounded-lg border border-amber-100">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span className="text-xs font-bold text-amber-700">{stats.pending} En attente</span>
          </div>
        </div>
      </div>

      <div className="bg-white p-2 rounded-xl shadow-sm border relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input 
          placeholder="Rechercher un client..." 
          className="pl-11 border-none bg-transparent focus-visible:ring-0" 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filtered.map((res) => (
          <Card key={res.id} className={cn(
            "group transition-all border-none shadow-sm",
            res.status === 'confirmed' ? "bg-green-50/30" : "bg-white"
          )}>
            <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg",
                  res.status === 'confirmed' ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"
                )}>
                  {res.firstName[0]}
                </div>
                <div>
                  <h4 className="font-bold">{res.firstName} {res.lastName}</h4>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {res.time}
                    </span>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3" /> {res.adults + res.children} pers.
                    </span>
                    <span className="text-xs text-ocean font-medium flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {res.positionNumber ? `N°${res.positionNumber} • ` : ''}{res.positionType}
                    </span>
                  </div>
                  <a
                    href={res.phone ? `tel:${normalizePhoneNumber(res.phone)}` : undefined}
                    className={cn(
                      "mt-2 inline-flex items-center gap-1 text-xs font-semibold",
                      res.phone ? "text-slate-700 hover:text-ocean" : "text-slate-400 pointer-events-none"
                    )}
                  >
                    <Phone className="w-3 h-3" />
                    {res.phone || 'Téléphone non disponible'}
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {res.status === 'pending' ? (
                  <>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="text-green-600 border-green-200 hover:bg-green-50 gap-2"
                      onClick={() => handleArrive(res.id)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Arrivé
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="text-amber-600 border-amber-200 hover:bg-amber-50 gap-2"
                      onClick={() => handleAbsent(res.id)}
                    >
                      <UserMinus className="w-4 h-4" />
                      Absent
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="text-red-600 border-red-200 hover:bg-red-50 gap-2"
                      onClick={() => handleCancel(res.id)}
                    >
                      <XCircle className="w-4 h-4" />
                      Annuler
                    </Button>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <Badge className={cn(
                      "capitalize px-3 py-1",
                      res.status === 'confirmed' ? "bg-green-500" : 
                      res.status === 'absent' ? "bg-slate-500" : "bg-red-500"
                    )}>
                      {res.status}
                    </Badge>
                    <Button variant="ghost" size="sm" onClick={() => update('reservations', res.id, { status: 'pending' })}>
                      Modifier
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}

        {filtered.length === 0 && (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-4">
            <CheckSquare className="w-16 h-16 opacity-20" />
            <p className="font-medium text-lg">Aucune réservation attendue pour le moment</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Helper for the icon in empty state
function CheckSquare(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 11 12 14 22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}
