import { useEffect, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

// Ventana de la intranet: encabezado, contenido que se desplaza y pie con los botones.
// Se cierra con la X o con Esc (no al hacer clic fuera, para no perder lo escrito).
interface Props {
    titulo: string;
    etiqueta?: string;
    descripcion?: string;
    onClose: () => void;
    onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
    pie?: ReactNode;
    ancho?: 'sm' | 'md' | 'lg' | 'xl' | '3xl';
    ocupado?: boolean;
    id?: string;
    children: ReactNode;
}

const ANCHOS = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl', '3xl': 'max-w-3xl' };

export const Dialogo = ({ titulo, etiqueta, descripcion, onClose, onSubmit, pie, ancho = 'lg', ocupado, id, children }: Props) => {
    useEffect(() => {
        const k = (e: KeyboardEvent) => e.key === 'Escape' && !ocupado && onClose();
        window.addEventListener('keydown', k);
        return () => window.removeEventListener('keydown', k);
    }, [onClose, ocupado]);

    const idTitulo = `${id ?? 'dialogo'}-titulo`;
    const cuerpo = (
        <>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 sm:px-7">{children}</div>
            {pie && <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:flex-row sm:justify-end sm:px-7">{pie}</footer>}
        </>
    );

    return (
        <div id={id} className="font-intranet fixed inset-0 z-[150] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
            <div role="dialog" aria-modal="true" aria-labelledby={idTitulo} className={`flex max-h-[94vh] w-full ${ANCHOS[ancho]} flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl`}>
                <header className="relative border-b border-slate-100 px-6 pb-4 pt-5 pr-14 sm:px-7">
                    {etiqueta && <p className="text-xs font-medium text-slate-500">{etiqueta}</p>}
                    <h2 id={idTitulo} className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">{titulo}</h2>
                    {descripcion && <p className="mt-1 text-sm text-slate-500">{descripcion}</p>}
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={ocupado}
                        aria-label="Cerrar"
                        className="absolute right-4 top-4 grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </header>
                {onSubmit ? (
                    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">{cuerpo}</form>
                ) : (
                    <div className="flex min-h-0 flex-1 flex-col">{cuerpo}</div>
                )}
            </div>
        </div>
    );
};

// Mensaje dentro de una ventana o sección: error, aviso o confirmación
export const Aviso = ({ tono = 'error', children }: { tono?: 'error' | 'ok' | 'info'; children: ReactNode }) => (
    <div
        role={tono === 'error' ? 'alert' : 'status'}
        className={`rounded-lg border px-4 py-3 text-sm ${
            tono === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : tono === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-600'
        }`}
    >
        {children}
    </div>
);
