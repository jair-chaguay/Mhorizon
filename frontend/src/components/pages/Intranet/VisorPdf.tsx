import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Loader2, X } from 'lucide-react';
import { BOTON_SECUNDARIO } from './estilos';

// Muestra un PDF sobre la pantalla en la que se está trabajando, sin salir de ella
export const VisorPdf = ({ titulo, obtener, onClose }: { titulo: string; obtener: () => Promise<Blob>; onClose: () => void }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const pedir = useRef(obtener);
  const cerrar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let creada: string | null = null;
    let vigente = true;
    pedir.current().then(
      (blob) => {
        if (!vigente) return;
        creada = URL.createObjectURL(blob);
        setUrl(creada);
      },
      () => vigente && setError(true),
    );
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, []);

  // Esc cierra y el foco vuelve al botón que lo abrió
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    cerrar.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('keydown', esc);
      antes?.focus();
    };
  }, [onClose]);

  // Fuera del contenido de la página: dentro quedaría debajo del menú lateral y del encabezado
  return createPortal(
    <div className="font-intranet fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/50 p-4 lg:p-8" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center gap-3 border-b border-slate-200 px-5 py-3">
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900">{titulo}</h2>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className={BOTON_SECUNDARIO}>
              <ExternalLink size={15} /> Abrir en otra pestaña
            </a>
          )}
          <button ref={cerrar} type="button" onClick={onClose} aria-label="Cerrar" className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600">
            <X size={18} />
          </button>
        </header>
        {url ? (
          <iframe src={url} title={titulo} className="min-h-0 w-full flex-1 bg-slate-100" />
        ) : (
          <p className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-600" role="status">
            {error ? 'No se pudo abrir el PDF. Cierre esta ventana e intente de nuevo.' : <><Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> Abriendo el PDF…</>}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
};
