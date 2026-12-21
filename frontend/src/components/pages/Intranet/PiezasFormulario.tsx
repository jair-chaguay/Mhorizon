import type { InputHTMLAttributes, ReactNode } from 'react';
import { Check } from 'lucide-react';

// Piezas de formulario de la intranet (perfil del cliente y "Añadir cliente"): misma etiqueta, casillas en forma
// de ficha e interruptor. Solo presentación: cada pantalla sigue manejando sus propios datos.

export const Campo = ({ etiqueta, htmlFor, id, ayuda, opcional, children }: { etiqueta: string; htmlFor?: string; id?: string; ayuda?: string; opcional?: boolean; children: ReactNode }) => (
    <div>
        {htmlFor ? (
            <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-slate-600">
                {etiqueta} {opcional && <span className="font-normal text-slate-400">· opcional</span>}
            </label>
        ) : (
            <p id={id} className="mb-1.5 text-xs font-medium text-slate-600">{etiqueta}</p>
        )}
        {children}
        {ayuda && <p className="mt-1 text-xs text-slate-400">{ayuda}</p>}
    </div>
);

// Casilla con forma de ficha: se marca entera al hacer clic
export const Ficha = ({ texto, ...props }: { texto: string } & InputHTMLAttributes<HTMLInputElement>) => (
    <label className={`inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[13px] font-medium text-slate-700 transition has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:text-brand-700 has-focus-visible:ring-2 has-focus-visible:ring-brand-600/30 ${props.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-slate-300'}`}>
        <input type="checkbox" {...props} className="peer sr-only" />
        <span aria-hidden className="grid h-4 w-4 shrink-0 place-items-center rounded border border-slate-300 bg-white text-white transition peer-checked:border-brand-600 peer-checked:bg-brand-600">
            <Check size={11} strokeWidth={3} />
        </span>
        {texto}
    </label>
);

export const Interruptor = (props: InputHTMLAttributes<HTMLInputElement>) => (
    <span className="relative inline-flex shrink-0">
        <input type="checkbox" {...props} className="peer sr-only" />
        <span aria-hidden className="h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600/30 peer-focus-visible:ring-offset-2" />
        <span aria-hidden className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
    </span>
);

export const Bloque = ({ titulo, ayuda, accion, children }: { titulo: string; ayuda?: string; accion?: ReactNode; children: ReactNode }) => (
    <section>
        <div className="mb-3 flex items-end justify-between gap-3 border-b border-slate-100 pb-2">
            <div>
                <h3 className="text-sm font-semibold text-slate-900">{titulo}</h3>
                {ayuda && <p className="mt-0.5 text-xs text-slate-500">{ayuda}</p>}
            </div>
            {accion}
        </div>
        {children}
    </section>
);
