import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { hace } from './aclaraciones';

export interface Notificacion {
  id: number;
  titulo: string;
  texto: string;
  creada: string;
}

// Cada tipo de pendiente (solicitudes de membresía, aclaraciones) va en su propio grupo, con su acceso a la lista completa
export interface GrupoNotificaciones {
  titulo: string;
  items: Notificacion[];
  onAbrir: (id: number) => void;
  onVerTodas: () => void;
}

// Campana de la barra superior: lo que espera a una persona del equipo. El número baja cuando se atiende.
export const Campana = ({ grupos, onDesplegar }: { grupos: GrupoNotificaciones[]; onDesplegar: () => void }) => {
  const [abierta, setAbierta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const conItems = grupos.filter((g) => g.items.length > 0);
  const n = conItems.reduce((total, g) => total + g.items.length, 0);

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setAbierta(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierta(false);
      boton.current?.focus();
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierta]);

  const ir = (accion: () => void) => {
    setAbierta(false);
    accion();
  };

  return (
    <div ref={raiz} className="relative">
      <button
        ref={boton}
        type="button"
        onClick={() => {
          setAbierta((a) => !a);
          onDesplegar();
        }}
        aria-expanded={abierta}
        aria-label={n ? `Notificaciones: ${n} por atender` : 'Notificaciones'}
        className="relative grid h-10 w-10 cursor-pointer place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600"
      >
        <Bell size={20} />
        {n > 0 && (
          <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-semibold leading-none text-white tabular-nums">
            {n > 99 ? '99+' : n}
          </span>
        )}
      </button>

      {abierta && (
        <div className="fixed inset-x-3 top-[68px] z-50 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          {n === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No hay notificaciones pendientes.</p>}
          {conItems.map((g) => (
            <section key={g.titulo} className="border-b border-slate-200 last:border-0">
              <div className="flex items-baseline justify-between gap-3 px-5 pb-1.5 pt-4">
                <h2 className="text-sm font-semibold text-slate-900">{g.titulo}</h2>
                <button type="button" onClick={() => ir(g.onVerTodas)} className="shrink-0 cursor-pointer text-[13px] font-semibold text-brand-700 hover:underline">
                  Ver todas
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {[...g.items].reverse().slice(0, 4).map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => ir(() => g.onAbrir(x.id))} className="block w-full cursor-pointer px-5 py-3 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-medium text-slate-800">{x.titulo}</span>
                        <span className="shrink-0 text-xs text-slate-500">{hace(x.creada)}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate-600">{x.texto}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

// Aviso que aparece unos segundos cuando llega algo nuevo con la intranet abierta
export const AvisoNueva = ({ titulo, texto, onAbrir, onCerrar }: { titulo: string; texto: string; onAbrir: () => void; onCerrar: () => void }) => {
  useEffect(() => {
    const t = setTimeout(onCerrar, 12_000);
    return () => clearTimeout(t);
  }, [onCerrar]);

  return (
    <div role="status" className="fixed inset-x-3 top-[76px] z-30 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:inset-x-auto sm:right-6 sm:w-96">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{titulo}</p>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate-600">{texto}</p>
        <button type="button" onClick={onAbrir} className="mt-2 cursor-pointer text-sm font-semibold text-brand-700 hover:underline">
          Abrir
        </button>
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso" className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900">
        <X size={16} />
      </button>
    </div>
  );
};
