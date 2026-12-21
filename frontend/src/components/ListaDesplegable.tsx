import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

// Lista desplegable con el estilo de la web (reemplaza al <select> del navegador, que se ve distinto en cada equipo).
// Sigue el patrón "combobox de solo selección" de WAI-ARIA: el foco se queda en el botón y las flechas recorren
// las opciones. Con "name" también funciona dentro de formularios que se leen con FormData, incluido "required".

export interface Opcion {
    valor: string;
    texto: string;
    /** Opcional: las opciones seguidas con el mismo grupo se muestran bajo ese título (como <optgroup>) */
    grupo?: string;
}

interface Props {
    opciones: Opcion[];
    value?: string;
    defaultValue?: string;
    onChange?: (valor: string) => void;
    onBlur?: () => void;
    name?: string;
    required?: boolean;
    placeholder?: string;
    id?: string;
    disabled?: boolean;
    invalido?: boolean;
    describedBy?: string;
    labelledBy?: string;
    /** Clases del botón, para que se vea igual que los demás campos del formulario */
    className?: string;
}

export const ListaDesplegable = ({
    opciones, value, defaultValue = '', onChange, onBlur, name, required, placeholder = 'Seleccione', id, disabled,
    invalido, describedBy, labelledBy, className = '',
}: Props) => {
    const base = useId();
    const idBoton = id ?? `${base}-boton`;
    const idLista = `${base}-lista`;
    const [interno, setInterno] = useState(defaultValue);
    const valor = value ?? interno;
    const [abierta, setAbierta] = useState(false);
    const [activa, setActiva] = useState(-1);
    const [pos, setPos] = useState<{ top: number; left: number; width: number; arriba: boolean; alto: number; fuente: string; bajo: number } | null>(null);
    const boton = useRef<HTMLButtonElement>(null);
    const lista = useRef<HTMLUListElement>(null);
    const busqueda = useRef({ texto: '', hasta: 0 });

    const elegida = opciones.find((o) => o.valor === valor);

    const ubicar = useCallback(() => {
        const r = boton.current?.getBoundingClientRect();
        if (!r) return;
        const debajo = window.innerHeight - r.bottom - 12;
        const encima = r.top - 12;
        const arriba = debajo < 220 && encima > debajo;
        setPos({
            top: r.bottom + 6, bajo: window.innerHeight - r.top + 6, left: r.left, width: r.width, arriba,
            alto: Math.min(288, arriba ? encima : debajo), fuente: getComputedStyle(boton.current!).fontFamily,
        });
    }, []);

    const abrir = (indice?: number) => {
        if (disabled) return;
        ubicar();
        setActiva(indice ?? Math.max(0, opciones.findIndex((o) => o.valor === valor)));
        setAbierta(true);
    };

    const cerrar = (devolverFoco = true) => {
        setAbierta(false);
        if (devolverFoco) boton.current?.focus();
    };

    const elegir = (i: number) => {
        const o = opciones[i];
        if (!o) return;
        if (value === undefined) setInterno(o.valor);
        onChange?.(o.valor);
        cerrar();
    };

    // La lista sigue al campo si la página o el modal se desplazan
    useLayoutEffect(() => {
        if (!abierta) return;
        const mover = () => ubicar();
        window.addEventListener('resize', mover);
        window.addEventListener('scroll', mover, true);
        return () => {
            window.removeEventListener('resize', mover);
            window.removeEventListener('scroll', mover, true);
        };
    }, [abierta, ubicar]);

    // Clic fuera: se cierra sin cambiar nada
    useEffect(() => {
        if (!abierta) return;
        const fuera = (e: PointerEvent) => {
            const t = e.target as Node;
            if (!boton.current?.contains(t) && !lista.current?.contains(t)) setAbierta(false);
        };
        document.addEventListener('pointerdown', fuera);
        return () => document.removeEventListener('pointerdown', fuera);
    }, [abierta]);

    // Si el formulario se limpia (form.reset()), la lista vuelve a su valor inicial
    useEffect(() => {
        const form = boton.current?.form;
        if (!form || value !== undefined) return;
        const limpiar = () => setInterno(defaultValue);
        form.addEventListener('reset', limpiar);
        return () => form.removeEventListener('reset', limpiar);
    }, [defaultValue, value]);

    useEffect(() => {
        if (abierta && activa >= 0) document.getElementById(`${idLista}-${activa}`)?.scrollIntoView({ block: 'nearest' });
    }, [abierta, activa, idLista]);

    const alTeclear = (e: React.KeyboardEvent) => {
        const ultimo = opciones.length - 1;
        if (!abierta) {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
                e.preventDefault();
                abrir(e.key === 'ArrowUp' ? ultimo : undefined);
            }
            return;
        }
        switch (e.key) {
            case 'ArrowDown': e.preventDefault(); setActiva((a) => Math.min(ultimo, a + 1)); return;
            case 'ArrowUp': e.preventDefault(); setActiva((a) => Math.max(0, a - 1)); return;
            case 'Home': e.preventDefault(); setActiva(0); return;
            case 'End': e.preventDefault(); setActiva(ultimo); return;
            case 'Enter': case ' ': e.preventDefault(); elegir(activa); return;
            case 'Escape': e.preventDefault(); e.stopPropagation(); cerrar(); return;
            case 'Tab': setAbierta(false); return;
        }
        // Escribir las primeras letras salta a esa opción
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
            const ahora = Date.now();
            const b = busqueda.current;
            b.texto = (ahora < b.hasta ? b.texto : '') + e.key.toLowerCase();
            b.hasta = ahora + 700;
            const i = opciones.findIndex((o) => o.texto.toLowerCase().startsWith(b.texto));
            if (i >= 0) setActiva(i);
        }
    };

    return (
        <div className="relative">
            <button
                ref={boton}
                id={idBoton}
                type="button"
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={abierta}
                aria-controls={idLista}
                aria-activedescendant={abierta && activa >= 0 ? `${idLista}-${activa}` : undefined}
                aria-labelledby={labelledBy ? `${labelledBy} ${idBoton}` : undefined}
                aria-invalid={invalido || undefined}
                aria-describedby={describedBy}
                aria-required={required || undefined}
                disabled={disabled}
                onClick={() => (abierta ? cerrar() : abrir())}
                onKeyDown={alTeclear}
                onBlur={() => !abierta && onBlur?.()}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 text-left ${className}`}
            >
                <span className={`truncate ${elegida ? '' : 'text-slate-400'}`}>{elegida?.texto ?? placeholder}</span>
                <ChevronDown size={17} aria-hidden className={`shrink-0 text-slate-400 transition-transform duration-150 ${abierta ? 'rotate-180' : ''}`} />
            </button>

            {/* Para formularios que se envían con FormData: lleva el valor y activa el aviso de "campo obligatorio" del navegador */}
            {name && (
                <input
                    tabIndex={-1}
                    aria-hidden
                    name={name}
                    value={valor}
                    required={required}
                    onChange={() => undefined}
                    onFocus={() => boton.current?.focus()}
                    className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0"
                />
            )}

            {abierta && pos && createPortal(
                <ul
                    ref={lista}
                    id={idLista}
                    role="listbox"
                    aria-labelledby={labelledBy}
                    style={{
                        position: 'fixed', left: pos.left, width: pos.width, maxHeight: pos.alto,
                        ...(pos.arriba ? { bottom: pos.bajo } : { top: pos.top }),
                        fontFamily: pos.fuente,
                    }}
                    className="z-[300] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_16px_40px_-12px_rgba(23,30,39,0.35)]"
                >
                    {opciones.map((o, i) => {
                        const sel = o.valor === valor;
                        const titulo = o.grupo && o.grupo !== opciones[i - 1]?.grupo ? o.grupo : null;
                        return [
                            titulo && (
                                <li key={`g-${titulo}`} role="presentation" aria-hidden className={`px-3 pb-1 text-[11px] font-semibold text-slate-400 ${i === 0 ? 'pt-1.5' : 'mt-1.5 border-t border-slate-100 pt-3'}`}>
                                    {titulo}
                                </li>
                            ),
                            <li
                                key={o.valor}
                                id={`${idLista}-${i}`}
                                role="option"
                                aria-selected={sel}
                                onPointerEnter={() => setActiva(i)}
                                onPointerDown={(e) => e.preventDefault()}
                                onClick={() => elegir(i)}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-[0.92rem] ${
                                    i === activa ? 'bg-brand-50 text-navy-900' : 'text-slate-700'
                                } ${sel ? 'font-semibold text-brand-700' : ''}`}
                            >
                                <span>{o.texto}</span>
                                {sel && <Check size={16} aria-hidden className="shrink-0 text-brand-600" />}
                            </li>,
                        ];
                    })}
                </ul>,
                document.body,
            )}
        </div>
    );
};
