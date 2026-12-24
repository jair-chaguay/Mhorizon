import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../../api/axios';

// Aclaraciones que piden los clientes sobre una respuesta ya enviada. La IA prepara el borrador y una persona lo revisa y lo envía.

export type EstadoAclaracion = 'pendiente' | 'procesando' | 'por_revisar' | 'enviada' | 'error';

export interface AclaracionPendiente {
  id: number;
  consulta_id: number;
  pregunta: string;
  estado: EstadoAclaracion;
  creada: string;
  cliente: string | null;
  empresa: string | null;
}

export type RefAclaracion = Pick<AclaracionPendiente, 'id' | 'consulta_id'>;

export interface Aclaracion {
  id: number;
  pregunta: string;
  estado: EstadoAclaracion;
  respuesta: string | null;
  respuesta_ia: string | null;
  fuera_de_tema: boolean;
  resumen_ia: string | null;
  created_at: string;
  respondida_at: string | null;
  enviada_por: { nombre: string; apellido: string } | null;
}

export const iaTrabajando = (e: EstadoAclaracion) => e === 'pendiente' || e === 'procesando';

export const ESTADO_ACLARACION: Record<EstadoAclaracion, { texto: string; clase: string }> = {
  pendiente: { texto: 'La IA la está preparando', clase: 'text-sky-700' },
  procesando: { texto: 'La IA la está preparando', clase: 'text-sky-700' },
  por_revisar: { texto: 'Por revisar', clase: 'text-amber-700' },
  error: { texto: 'Por redactar', clase: 'text-rose-700' },
  enviada: { texto: 'Respondida', clase: 'text-emerald-700' },
};

export const fechaHora = (f?: string | null) => (f ? new Date(f).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

export const hace = (f: string) => {
  const min = Math.max(1, Math.round((Date.now() - new Date(f).getTime()) / 60000));
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'hace 1 día' : `hace ${d} días`;
};

const CADA = 60_000;

// Lista de pendientes, al día mientras la intranet está abierta. "nueva" es la que acaba de llegar, para avisar en pantalla
export const useAclaracionesPendientes = () => {
  const [pendientes, setPendientes] = useState<AclaracionPendiente[] | null>(null);
  const [nueva, setNueva] = useState<AclaracionPendiente | null>(null);
  const [error, setError] = useState(false);
  const vistas = useRef<Set<number> | null>(null);

  const actualizar = useCallback(async () => {
    try {
      const { data } = await api.get('/consultas-tributarias/aclaraciones-pendientes');
      const lista = data as AclaracionPendiente[];
      const recien = vistas.current ? lista.filter((a) => !vistas.current!.has(a.id)) : [];
      vistas.current = new Set([...(vistas.current ?? []), ...lista.map((a) => a.id)]);
      setPendientes(lista);
      setNueva((n) => recien.at(-1) ?? (n && lista.some((a) => a.id === n.id) ? n : null));
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    const siSeVe = () => document.visibilityState === 'visible' && void actualizar();
    siSeVe();
    const cada = setInterval(siSeVe, CADA);
    document.addEventListener('visibilitychange', siSeVe);
    return () => {
      clearInterval(cada);
      document.removeEventListener('visibilitychange', siSeVe);
    };
  }, [actualizar]);

  const cerrarNueva = useCallback(() => setNueva(null), []);

  return { pendientes, error, actualizar, nueva, cerrarNueva };
};
