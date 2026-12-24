import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { hace, type AclaracionPendiente, type RefAclaracion } from './aclaraciones';

// Campana de la barra superior: aclaraciones que esperan respuesta. El número baja cuando se responden.
export const Campana = ({ pendientes, onAbrir, onVerTodas, onDesplegar }: { pendientes: AclaracionPendiente[]; onAbrir: (a: RefAclaracion) => void; onVerTodas: () => void; onDesplegar: () => void }) => {
  const [abierta, setAbierta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const n = pendientes.length;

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
        aria-label={n ? `Notificaciones: ${n} ${n === 1 ? 'aclaración' : 'aclaraciones'} por responder` : 'Notificaciones'}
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
        <div className="fixed inset-x-3 top-[68px] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <p className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">Aclaraciones por responder</p>
          {n === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No hay aclaraciones pendientes.</p>
          ) : (
            <>
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {[...pendientes].reverse().slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => ir(() => onAbrir(a))} className="block w-full cursor-pointer px-5 py-3.5 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-semibold text-slate-900">{a.cliente}</span>
                        <span className="shrink-0 text-xs text-slate-500">{hace(a.creada)}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate-600">{a.pregunta}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => ir(onVerTodas)} className="w-full cursor-pointer border-t border-slate-100 px-5 py-3 text-sm font-semibold text-brand-700 transition hover:bg-slate-50">
                Ver todas
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

// Aviso que aparece unos segundos cuando llega una aclaración con la intranet abierta
export const AvisoNueva = ({ aclaracion, onAbrir, onCerrar }: { aclaracion: AclaracionPendiente; onAbrir: (a: RefAclaracion) => void; onCerrar: () => void }) => {
  useEffect(() => {
    const t = setTimeout(onCerrar, 12_000);
    return () => clearTimeout(t);
  }, [aclaracion.id, onCerrar]);

  return (
    <div role="status" className="fixed inset-x-3 top-[76px] z-30 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:inset-x-auto sm:right-6 sm:w-96">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{aclaracion.cliente} pidió una aclaración</p>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate-600">{aclaracion.pregunta}</p>
        <button type="button" onClick={() => onAbrir(aclaracion)} className="mt-2 cursor-pointer text-sm font-semibold text-brand-700 hover:underline">
          Abrir
        </button>
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso" className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900">
        <X size={16} />
      </button>
    </div>
  );
};
