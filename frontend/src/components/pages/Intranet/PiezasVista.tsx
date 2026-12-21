import type { ReactNode } from 'react';

// Piezas de las pantallas de la intranet y del Portal Cliente: encabezado, secciones, botón de ícono y estado vacío.

export const CabeceraVista = ({ titulo, descripcion, acciones }: { titulo: string; descripcion?: ReactNode; acciones?: ReactNode }) => (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
            <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">{titulo}</h1>
            {descripcion && <p className="mt-1 text-sm text-slate-500">{descripcion}</p>}
        </div>
        {acciones && <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">{acciones}</div>}
    </div>
);

export const Seccion = ({ titulo, descripcion, accion, children, sinRelleno, className = '' }: { titulo?: string; descripcion?: ReactNode; accion?: ReactNode; children: ReactNode; sinRelleno?: boolean; className?: string }) => (
    <section className={`rounded-xl border border-slate-200 bg-white ${sinRelleno ? 'overflow-hidden' : 'p-5 sm:p-6'} ${className}`}>
        {(titulo || accion) && (
            <div className={`flex items-start justify-between gap-3 ${sinRelleno ? 'border-b border-slate-100 px-5 py-4 sm:px-6' : 'mb-4'}`}>
                <div>
                    {titulo && <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>}
                    {descripcion && <p className="mt-0.5 text-[13px] text-slate-500">{descripcion}</p>}
                </div>
                {accion}
            </div>
        )}
        {children}
    </section>
);

export const BotonIcono = ({ titulo, tono, onClick, disabled, children }: { titulo: string; tono?: 'ok' | 'peligro'; onClick: () => void; disabled?: boolean; children: ReactNode }) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title={titulo}
        aria-label={titulo}
        className={`grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition disabled:cursor-not-allowed disabled:opacity-50 ${
            tono === 'ok' ? 'hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700' : tono === 'peligro' ? 'hover:border-rose-400 hover:bg-rose-50 hover:text-rose-600' : 'hover:border-brand-600 hover:text-brand-700'
        }`}
    >
        {children}
    </button>
);

export const EstadoVacio = ({ icono, titulo, texto, accion }: { icono?: ReactNode; titulo: string; texto?: ReactNode; accion?: ReactNode }) => (
    <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
        {icono && <span className="text-slate-300">{icono}</span>}
        <p className="text-sm font-medium text-slate-700">{titulo}</p>
        {texto && <p className="max-w-sm text-xs text-slate-500">{texto}</p>}
        {accion && <div className="mt-2">{accion}</div>}
    </div>
);
