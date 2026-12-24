import { usePendientes } from './pendientes';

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

export const useAclaracionesPendientes = () => usePendientes<AclaracionPendiente>('/consultas-tributarias/aclaraciones-pendientes');
