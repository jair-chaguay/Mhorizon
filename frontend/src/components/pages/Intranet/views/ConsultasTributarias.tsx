import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import DOMPurify from 'dompurify';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  FileText,
  HelpCircle,
  Inbox,
  Link2,
  Loader2,
  Mail,
  PenLine,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import api from '../../../../api/axios';
import EditorRichText from './EditorRichText';
import FirmarInforme from './FirmarInforme';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { ESTADO_ACLARACION, type Aclaracion, type AclaracionPendiente, type RefAclaracion } from '../aclaraciones';
import { abrirEnPestana, pdfEnviado } from '../pdf';
import { ListaAclaraciones } from './ListaAclaraciones';
import { RevisarAclaracion } from './RevisarAclaracion';

// Solo los administradores (rol 3, "Administradores del Sistema") pueden borrar consultas
const rolActual = (): number | null => {
  try {
    return JSON.parse(localStorage.getItem('user') ?? 'null')?.rol_id ?? null;
  } catch {
    return null;
  }
};

type Estado = 'pendiente' | 'procesando' | 'por_revisar' | 'enviada' | 'error' | 'esperando_info' | 'reestructurada';
type Filtro = 'por_revisar' | 'por_firmar' | 'en_cola' | 'esperando' | 'enviada' | 'todas';

// Estados en los que la respuesta ya no se edita
const CERRADAS: Estado[] = ['enviada', 'esperando_info', 'reestructurada'];

interface Consultante {
  id: number;
  nombres: string;
  titulo?: string | null;
  correo: string;
  telefono?: string;
  cargo?: string;
  empresa: string;
  actividad_economica?: string | null;
  ingresos?: string | null;
  prueba_vence_at?: string | null;
}

interface ConsultaResumen {
  id: number;
  tipo: string | null;
  asunto: string | null;
  consulta?: string;
  estado: Estado;
  requiere_especialista: boolean;
  created_at: string;
  respondida_at: string | null;
  consulta_origen_id?: number | null;
  aclaraciones_por_revisar?: number;
  por_firmar_at?: string | null;
  firmado_at?: string | null;
  consultante: Consultante;
}

interface ConsultaDetalle extends ConsultaResumen {
  consulta: string;
  respuesta: string | null;
  respuesta_ia: string | null;
  resumen_ia: string | null;
  documento: string | null;
  firmado_por: string | null;
  puede_firmar: boolean;
  archivos: { indice: number; nombre: string; tamano: number | null }[];
  enviada_por: { nombre: string; apellido: string } | null;
  informacion_faltante_ia: string | null;
  solicitud_informacion: string | null;
  solicitud_enviada_at: string | null;
  solicitada_por: { nombre: string; apellido: string } | null;
  reestructurada_en: number | null;
  cupos_cliente: number;
  limite_cliente: number;
  aclaraciones: Aclaracion[];
}

// Los estados se muestran solo como texto de color (sin etiquetas)
const ESTADOS: Record<Estado, { texto: string; clase: string }> = {
  pendiente: { texto: 'En cola de la IA', clase: 'text-slate-500' },
  procesando: { texto: 'IA trabajando', clase: 'text-sky-700' },
  por_revisar: { texto: 'Por revisar', clase: 'text-amber-700' },
  enviada: { texto: 'Enviada', clase: 'text-emerald-700' },
  error: { texto: 'Error de la IA', clase: 'text-rose-700' },
  esperando_info: { texto: 'Esperando al cliente', clase: 'text-violet-700' },
  reestructurada: { texto: 'Reestructurada', clase: 'text-slate-500' },
};

const TIPOS: Record<string, string> = {
  tributaria: 'Tributaria',
  contable: 'Contable',
  otros: 'Otros relacionados',
  tributaria_contable: 'Tributaria y contable',
  fuera_de_alcance: 'Fuera de alcance',
};

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'por_revisar', texto: 'Por revisar' },
  { id: 'por_firmar', texto: 'Por firmar' },
  { id: 'en_cola', texto: 'En cola de la IA' },
  { id: 'esperando', texto: 'Esperando al cliente' },
  { id: 'enviada', texto: 'Enviadas' },
  { id: 'todas', texto: 'Todas' },
];

const porFirmar = (c: ConsultaResumen) => !!c.por_firmar_at && !CERRADAS.includes(c.estado);

// Por revisar incluye las que dieron error: también necesitan a una persona. Las aclaraciones van en su propia sección
const coincide = (c: ConsultaResumen, f: Filtro) =>
  f === 'todas'
    ? true
    : f === 'por_firmar'
      ? porFirmar(c)
      : f === 'enviada'
        ? c.estado === 'enviada'
        : f === 'en_cola'
          ? c.estado === 'pendiente' || c.estado === 'procesando'
          : f === 'esperando'
            ? c.estado === 'esperando_info'
            : (c.estado === 'por_revisar' || c.estado === 'error') && !porFirmar(c);

// "consulta tributaria del 21 de diciembre de 2026", igual que en el correo de la respuesta
const consultaConFecha = (d: ConsultaDetalle) => {
  const tipo = d.tipo && ['tributaria', 'contable', 'tributaria_contable'].includes(d.tipo) ? ` ${TIPOS[d.tipo].toLowerCase()}` : '';
  const dia = new Date(d.created_at).toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' });
  return `consulta${tipo} del ${dia}`;
};

// Mensaje inicial para pedir información, con lo que anotó la IA. El cierre y la firma los pone el correo
const borradorSolicitud = (d: ConsultaDetalle) => {
  const nombre = d.consultante.nombres.trim();
  const faltante = (d.informacion_faltante_ia ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const items = faltante.length ? faltante.map((f) => `- ${f}`).join('\n') : '- ';
  return (
    `Estimado(a) ${nombre}:\n\n` +
    `En atención a su ${consultaConFecha(d)} (N.º CTC-${d.id}), ` +
    `para entregarle una respuesta completa necesitamos que nos confirme lo siguiente:\n\n${items}`
  );
};

// El mensaje no puede quedar con viñetas vacías
const solicitudCompleta = (m: string) => m.trim().length >= 20 && !/^\s*-\s*$/m.test(m);

// Plazo de respuesta de referencia: 2 días hábiles (el mismo que promete la membresía)
const HORAS_ALERTA = 24;
const HORAS_VENCIDA = 48;

const fecha = (f?: string | null) =>
  f ? new Date(f).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const fechaCorta = (f?: string | null) => (f ? new Date(f).toLocaleDateString('es-EC', { dateStyle: 'medium' }) : '—');

const horasDesde = (f: string) => (Date.now() - new Date(f).getTime()) / 3600000;

const hace = (f?: string | null) => {
  if (!f) return '—';
  const h = horasDesde(f);
  if (h < 1) return `hace ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `hace ${Math.round(h)} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'hace 1 día' : `hace ${d} días`;
};

const tamano = (b: number | null) =>
  b == null ? '' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

const textoPlano = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const mensajeError = (e: unknown, porDefecto: string) =>
  axios.isAxiosError(e) && e.response?.data?.message ? String(e.response.data.message) : porDefecto;

// ------------------------------------------------------------------ Piezas

const Insignia = ({ c }: { c: ConsultaResumen }) => {
  const { texto, clase } = porFirmar(c) ? { texto: 'Por firmar', clase: 'text-brand-700' } : ESTADOS[c.estado];
  return (
    <span className={`whitespace-nowrap text-[13px] font-semibold ${clase}`}>
      {texto}
      {c.estado === 'enviada' && c.firmado_at && ' y firmada'}
    </span>
  );
};

// Cuánto lleva esperando una consulta sin responder
const Espera = ({ desde }: { desde: string }) => {
  const h = horasDesde(desde);
  const clase = h >= HORAS_VENCIDA ? 'text-rose-600' : h >= HORAS_ALERTA ? 'text-amber-700' : 'text-slate-500';
  return (
    <span className="block" title={`Recibida el ${fecha(desde)}`}>
      <span className="block text-[13px] tabular-nums text-slate-700">{fechaCorta(desde)}</span>
      <span className={`block text-xs font-medium ${clase}`}>{hace(desde)}</span>
    </span>
  );
};

const Tarjeta = ({ titulo, accion, children, className = '' }: { titulo: string; accion?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <div className={`rounded-xl border border-slate-200 bg-white ${className}`}>
    <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
      <p className="text-xs font-semibold text-slate-400">{titulo}</p>
      {accion}
    </div>
    <div className="p-4">{children}</div>
  </div>
);

const Boton = ({ variante = 'secundario', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'principal' | 'secundario' | 'texto' }) => {
  const estilos = {
    principal: 'bg-brand-600 text-white hover:bg-brand-700 font-semibold shadow-sm',
    secundario: 'border border-slate-200 bg-white text-slate-700 hover:border-brand-500 hover:text-brand-700',
    texto: 'text-slate-500 hover:text-brand-700',
  }[variante];
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 ${estilos} ${className}`}
    />
  );
};

// Ventana de confirmación propia (en vez de window.confirm)
const Confirmar = ({
  titulo,
  texto,
  aceptar,
  peligro = false,
  ocupado = false,
  onAceptar,
  onCancelar,
}: {
  titulo: string;
  texto: React.ReactNode;
  aceptar: string;
  peligro?: boolean;
  ocupado?: boolean;
  onAceptar: () => void;
  onCancelar: () => void;
}) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !ocupado && onCancelar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ocupado, onCancelar]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => !ocupado && onCancelar()}>
      <div role="dialog" aria-modal="true" aria-labelledby="confirmar-titulo" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 id="confirmar-titulo" className="text-base font-semibold text-slate-800">{titulo}</h3>
        <div className="mt-2 text-sm leading-relaxed text-slate-600">{texto}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Boton onClick={onCancelar} disabled={ocupado}>Cancelar</Boton>
          <Boton variante="principal" autoFocus onClick={onAceptar} disabled={ocupado} className={peligro ? '!bg-rose-600 hover:!bg-rose-700' : ''}>
            {ocupado && <Loader2 size={15} className="animate-spin" />}
            {aceptar}
          </Boton>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ Vista

type Pregunta =
  | { tipo: 'enviar' }
  | { tipo: 'firmar' }
  | { tipo: 'restaurar' }
  | { tipo: 'salir'; destino: number | null | RefAclaracion }
  | { tipo: 'solicitar' };

// La sección abierta y la aclaración que se revisa las lleva la intranet, porque también se llega desde la campana
export interface LugarConsultorias {
  seccion: 'consultas' | 'aclaraciones';
  aclaracion: RefAclaracion | null;
}

interface Props {
  lugar: LugarConsultorias;
  consultaInicial?: number | null;
  onConsultaInicial?: () => void;
  onLugar: (l: LugarConsultorias) => void;
  pendientes: AclaracionPendiente[] | null;
  errorPendientes: boolean;
  actualizarPendientes: () => Promise<void>;
}

const ConsultasTributarias: React.FC<Props> = ({ lugar, consultaInicial, onConsultaInicial,onLugar, pendientes, errorPendientes, actualizarPendientes }) => {
  // Alto visible de la barra superior fija: la barra del editor se queda justo debajo al bajar
  const [altoBarra, setAltoBarra] = useState(0);
  const observador = useRef<ResizeObserver | null>(null);
  const barraRef = useCallback((el: HTMLDivElement | null) => {
    observador.current?.disconnect();
    if (!el) return;
    const medir = () => setAltoBarra(el.offsetHeight);
    medir();
    observador.current = new ResizeObserver(medir);
    observador.current.observe(el);
  }, []);
  const [lista, setLista] = useState<ConsultaResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('por_revisar');
  const [busqueda, setBusqueda] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [soloEspecialista, setSoloEspecialista] = useState(false);

  const [detalle, setDetalle] = useState<ConsultaDetalle | null>(null);
  const [abriendo, setAbriendo] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [guardado, setGuardado] = useState('');
  const [guardadoEn, setGuardadoEn] = useState<Date | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [solicitud, setSolicitud] = useState('');
  const [solicitando, setSolicitando] = useState(false);
  const esAdmin = rolActual() === 3;
  const [borrar, setBorrar] = useState<{ id: number; cliente: string } | null>(null);
  const [borrando, setBorrando] = useState(false);

  const confirmarBorrado = async () => {
    if (!borrar) return;
    setBorrando(true);
    try {
      await api.delete(`/consultas-tributarias/${borrar.id}`);
      setLista((l) => l.filter((x) => x.id !== borrar.id));
      if (detalle?.id === borrar.id) setDetalle(null);
      setAviso({ tipo: 'ok', texto: `Se borró la consulta CTC-${borrar.id}.` });
      setBorrar(null);
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo borrar la consulta.') });
      setBorrar(null);
    } finally {
      setBorrando(false);
    }
  };

  const dialogoBorrar = borrar && (
    <Confirmar
      titulo={`¿Borrar la consulta CTC-${borrar.id}?`}
      texto={<>Se borran la consulta{borrar.cliente ? ` de ${borrar.cliente}` : ''}, su borrador y sus documentos. No se puede deshacer.</>}
      aceptar="Borrar consulta"
      peligro
      ocupado={borrando}
      onAceptar={confirmarBorrado}
      onCancelar={() => setBorrar(null)}
    />
  );

  const editable = !!detalle && !CERRADAS.includes(detalle.estado);
  const sinGuardar = editable && texto !== guardado;

  // Lista visible: busca por cliente, empresa, correo o número; las por revisar van de la más antigua a la más nueva
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase().replace(/^ctc?-?/, '');
    const r = lista.filter(
      (c) =>
        coincide(c, filtro) &&
        (!tipoFiltro || c.tipo === tipoFiltro) &&
        (!soloEspecialista || (c.requiere_especialista && !CERRADAS.includes(c.estado))) &&
        (!q ||
          String(c.id).includes(q) ||
          [c.consultante?.nombres, c.consultante?.empresa, c.consultante?.correo, c.asunto]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q)))
    );
    return filtro === 'por_revisar' || filtro === 'por_firmar' || filtro === 'en_cola'
      ? [...r].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))
      : r;
  }, [lista, filtro, busqueda, tipoFiltro, soloEspecialista]);

  const conteo = useMemo(() => Object.fromEntries(FILTROS.map((f) => [f.id, lista.filter((c) => coincide(c, f.id)).length])) as Record<Filtro, number>, [lista]);
  const atrasadas = useMemo(() => lista.filter((c) => coincide(c, 'por_revisar') && horasDesde(c.created_at) >= HORAS_VENCIDA).length, [lista]);
  const especialista = useMemo(() => lista.filter((c) => c.requiere_especialista && !CERRADAS.includes(c.estado)).length, [lista]);

  const cargarLista = useCallback(async () => {
    setCargando(true);
    setErrorLista(null);
    try {
      const { data } = await api.get('/consultas-tributarias');
      setLista(data);
    } catch (e) {
      setErrorLista(mensajeError(e, 'No se pudo cargar la lista de consultorías.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarLista();
  }, [cargarLista]);

  const abrir = async (id: number) => {
    setAviso(null);
    setAbriendo(id);
    try {
      const { data } = await api.get(`/consultas-tributarias/${id}`);
      const inicial = data.respuesta ?? data.respuesta_ia ?? '';
      setDetalle(data);
      setTexto(inicial);
      setGuardado(inicial);
      setGuardadoEn(null);
      document.querySelector('main')?.scrollTo({ top: 0 });
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo abrir la consulta.') });
    } finally {
      setAbriendo(null);
    }
  };

  useEffect(() => {
    if (!consultaInicial) return;
    void abrir(consultaInicial);
    onConsultaInicial?.();
  }, [consultaInicial, onConsultaInicial]);

  // Ir a otra consulta (o a la lista) avisando si hay cambios sin guardar
  const irA = (destino: number | null | RefAclaracion) => {
    if (sinGuardar) return setPregunta({ tipo: 'salir', destino });
    salir(destino);
  };

  const irAAclaracion = (a: RefAclaracion) => irA(a);

  const salir = (destino: number | null | RefAclaracion) => {
    setPregunta(null);
    if (destino !== null && typeof destino === 'object') {
      setDetalle(null);
      return onLugar({ seccion: 'aclaraciones', aclaracion: destino });
    }
    if (destino !== null) return abrir(destino);
    setDetalle(null);
    setAviso(null);
    cargarLista();
  };

  const guardar = async () => {
    if (!detalle || guardando || !editable || texto === guardado) return;
    setGuardando(true);
    try {
      await api.put(`/consultas-tributarias/${detalle.id}`, { respuesta: texto });
      setGuardado(texto);
      setGuardadoEn(new Date());
      setAviso(null);
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo guardar el borrador.') });
    } finally {
      setGuardando(false);
    }
  };

  // Ctrl/Cmd + S guarda el borrador
  useEffect(() => {
    if (!detalle || !editable) return;
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        guardar();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const vistaPrevia = () => {
    if (!detalle) return;
    abrirEnPestana(
      async () => (await api.post(`/consultas-tributarias/${detalle.id}/vista-previa`, { respuesta: texto }, { responseType: 'blob' })).data,
      () => setAviso({ tipo: 'error', texto: 'No se pudo generar la vista previa del PDF.' })
    );
  };

  const enviar = async () => {
    if (!detalle) return;
    setEnviando(true);
    try {
      const { data } = await api.post(`/consultas-tributarias/${detalle.id}/enviar`, { respuesta: texto });
      setPregunta(null);
      await abrir(detalle.id);
      setAviso({ tipo: 'ok', texto: data.message || 'Respuesta enviada al cliente.' });
    } catch (e) {
      setPregunta(null);
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo enviar la respuesta. Intente de nuevo.') });
    } finally {
      setEnviando(false);
    }
  };

  // El equipo la deja lista para la firma de Milton, o la devuelve a revisión
  const marcarPorFirmar = async (lista: boolean) => {
    if (!detalle) return;
    setEnviando(true);
    try {
      const { data } = await api.post(`/consultas-tributarias/${detalle.id}/por-firmar`, { respuesta: texto, lista });
      setGuardado(texto);
      setDetalle((d) => d && { ...d, por_firmar_at: lista ? new Date().toISOString() : null });
      setAviso({ tipo: 'ok', texto: data.message });
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo cambiar el estado. Intente de nuevo.') });
    } finally {
      setEnviando(false);
    }
  };

  const solicitarInformacion = async () => {
    if (!detalle) return;
    if (!solicitudCompleta(solicitud)) {
      setPregunta(null);
      setAviso({ tipo: 'error', texto: 'Complete el mensaje con la información que necesita (no deje viñetas vacías).' });
      return;
    }
    setSolicitando(true);
    try {
      const { data } = await api.post(`/consultas-tributarias/${detalle.id}/solicitar-informacion`, { mensaje: solicitud });
      setPregunta(null);
      await abrir(detalle.id);
      setAviso({ tipo: 'ok', texto: data.message || 'Se pidió la información al cliente.' });
    } catch (e) {
      setPregunta(null);
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo enviar la solicitud. Intente de nuevo.') });
    } finally {
      setSolicitando(false);
    }
  };

  const copiarCorreo = async (correo: string) => {
    try {
      await navigator.clipboard.writeText(correo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      /* sin portapapeles */
    }
  };

  const avisoHtml = aviso && (
    <div
      role={aviso.tipo === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${aviso.tipo === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
    >
      {aviso.tipo === 'ok' ? <CheckCircle2 size={17} className="mt-px shrink-0" /> : <AlertTriangle size={17} className="mt-px shrink-0" />}
      <span className="flex-1">{aviso.texto}</span>
      <button onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="cursor-pointer opacity-60 hover:opacity-100">
        <X size={16} />
      </button>
    </div>
  );

  // ================================================================ Una aclaración
  if (lugar.aclaracion) {
    return (
      <RevisarAclaracion
        key={lugar.aclaracion.id}
        aclaracion={lugar.aclaracion}
        onVolver={() => {
          onLugar({ seccion: 'aclaraciones', aclaracion: null });
          void actualizarPendientes();
        }}
        onEnviada={(mensaje) => {
          onLugar({ seccion: 'aclaraciones', aclaracion: null });
          setAviso({ tipo: 'ok', texto: mensaje });
          void actualizarPendientes();
          void cargarLista();
        }}
        onVerConsulta={(id) => {
          onLugar({ seccion: 'consultas', aclaracion: null });
          // Si había otra consulta abierta con cambios sin guardar, avisa antes de cambiarla
          if (!sinGuardar) void abrir(id);
          else if (detalle?.id !== id) irA(id);
        }}
      />
    );
  }

  // ================================================================ Detalle
  if (detalle && lugar.seccion === 'consultas') {
    const enviada = detalle.estado === 'enviada';
    const cerrada = !editable;
    const puedeSolicitar = detalle.estado === 'por_revisar' || detalle.estado === 'error';
    const enCola = detalle.estado === 'pendiente' || detalle.estado === 'procesando';
    const c = detalle.consultante;
    const pos = visibles.findIndex((x) => x.id === detalle.id);
    const anterior = pos > 0 ? visibles[pos - 1] : null;
    const siguiente = pos >= 0 && pos < visibles.length - 1 ? visibles[pos + 1] : null;
    const palabras = textoPlano(texto).split(' ').filter(Boolean).length;
    const vacia = palabras === 0;

    return (
      <div className="mx-auto max-w-350 space-y-4">
        {/* Barra superior */}
        <div ref={barraRef} className="sticky -top-4 z-20 -mx-4 border-b border-slate-200 bg-[#f4f5f7]/95 px-4 py-3 backdrop-blur lg:-top-8 lg:-mx-8 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Boton variante="texto" onClick={() => irA(null)} className="-ml-2 px-2">
              <ArrowLeft size={16} /> Lista
            </Boton>
            <span className="h-5 w-px bg-slate-200" />
            <h2 className="text-lg font-semibold text-slate-800">CTC-{detalle.id}</h2>
            <Insignia c={detalle} />
            {detalle.tipo && <span className="text-[13px] text-slate-500">· {TIPOS[detalle.tipo] ?? detalle.tipo}</span>}
            {editable && <Espera desde={detalle.created_at} />}
            <div className="ml-auto flex items-center gap-1">
              {pos >= 0 && <span className="mr-1 hidden text-xs text-slate-400 sm:inline">{pos + 1} de {visibles.length}</span>}
              <Boton onClick={() => anterior && irA(anterior.id)} disabled={!anterior || abriendo !== null} aria-label="Consulta anterior" className="px-2">
                <ChevronLeft size={16} />
              </Boton>
              <Boton onClick={() => siguiente && irA(siguiente.id)} disabled={!siguiente || abriendo !== null} aria-label="Consulta siguiente" className="px-2">
                <ChevronRight size={16} />
              </Boton>
              {esAdmin && (
                <Boton onClick={() => setBorrar({ id: detalle.id, cliente: c?.nombres ?? '' })} className="ml-1 hover:!border-rose-300 hover:!text-rose-600">
                  <Trash2 size={15} /> Borrar
                </Boton>
              )}
            </div>
          </div>
        </div>

        {avisoHtml}
        {dialogoBorrar}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* ------------------------------ El caso */}
          <aside className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pr-1">
            {detalle.consulta_origen_id && (
              <div className="flex items-start gap-2.5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-800">
                <Link2 size={17} className="mt-px shrink-0" />
                <span className="flex-1">
                  Reestructuración de la{' '}
                  <button onClick={() => irA(detalle.consulta_origen_id!)} className="cursor-pointer font-semibold underline">
                    CTC-{detalle.consulta_origen_id}
                  </button>
                  : el cliente completó la información que se le pidió (está al final de la consulta). No se descuenta
                </span>
              </div>
            )}

            {detalle.requiere_especialista && !cerrada && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <AlertTriangle size={17} className="mt-px shrink-0" />
                <span>La IA sugiere que un especialista revise este caso con más cuidado antes de enviarlo.</span>
              </div>
            )}

            <Tarjeta titulo="Consulta del cliente">
              {detalle.asunto && <p className="mb-2 text-[0.95rem] font-semibold text-slate-800">{detalle.asunto}</p>}
              <p className="whitespace-pre-wrap text-[0.92rem] leading-relaxed text-slate-700">{detalle.consulta}</p>
              <p className="mt-3 text-xs text-slate-400">Recibida el {fecha(detalle.created_at)}</p>
            </Tarjeta>

            {detalle.archivos.length > 0 && (
              <Tarjeta titulo={`Documentos (${detalle.archivos.length})`}>
                <div className="space-y-1.5">
                  {detalle.archivos.map((a) => (
                    <button
                      key={a.indice}
                      onClick={() =>
                        abrirEnPestana(
                          async () => (await api.get(`/consultas-tributarias/${detalle.id}/archivo/${a.indice}`, { responseType: 'blob' })).data,
                          () => setAviso({ tipo: 'error', texto: 'No se pudo abrir el archivo.' })
                        )
                      }
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-left text-sm text-slate-700 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                    >
                      <FileText size={16} className="shrink-0 text-brand-600" />
                      <span className="min-w-0 flex-1 truncate">{a.nombre}</span>
                      <span className="shrink-0 text-xs text-slate-400">{tamano(a.tamano)}</span>
                      <Eye size={14} className="shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              </Tarjeta>
            )}

            {detalle.resumen_ia && (
              <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-4">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-sky-700">
                  <Sparkles size={13} /> Nota de la IA para el revisor
                </p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{detalle.resumen_ia}</p>
              </div>
            )}

            {detalle.informacion_faltante_ia && !cerrada && (
              <div className="rounded-xl border border-violet-100 bg-violet-50/60 p-4">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                  <HelpCircle size={13} /> Información que le faltó a la IA
                </p>
                <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
                  {detalle.informacion_faltante_ia
                    .split('\n')
                    .filter((l) => l.trim())
                    .map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                </ul>
                <p className="mt-2 text-xs text-slate-500">Si es indispensable, use «Pedir información» abajo.</p>
              </div>
            )}

            <Tarjeta titulo="Cliente">
              <p className="font-semibold text-slate-800">{c.nombres}</p>
              <p className="text-sm text-slate-500">{[c.cargo, c.empresa].filter(Boolean).join(' · ')}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <a href={`mailto:${c.correo}`} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 ring-1 ring-slate-200 hover:text-brand-700">
                  <Mail size={13} className="shrink-0" /> <span className="truncate">{c.correo}</span>
                </a>
                <button onClick={() => copiarCorreo(c.correo)} className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:text-brand-700" aria-label="Copiar correo">
                  <Copy size={13} /> {copiado ? 'Copiado' : 'Copiar'}
                </button>
                {c.telefono && (
                  <a href={`tel:${c.telefono.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 ring-1 ring-slate-200 hover:text-brand-700">
                    <Phone size={13} /> {c.telefono}
                  </a>
                )}
              </div>
              <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-sm">
                <dt className="flex items-center gap-1.5 text-slate-400"><Building2 size={13} /> Actividad</dt>
                <dd className="text-slate-700">{c.actividad_economica || '—'}</dd>
                <dt className="text-slate-400">Ingresos</dt>
                <dd className="text-slate-700">{c.ingresos || '—'}</dd>
                <dt className="text-slate-400">Prueba</dt>
                <dd className="text-slate-700">{c.prueba_vence_at ? `hasta el ${fechaCorta(c.prueba_vence_at)}` : '—'}</dd>
                <dt className="text-slate-400">Consultas</dt>
                <dd className="text-slate-700">{detalle.cupos_cliente} de {detalle.limite_cliente} disponibles</dd>
              </dl>
            </Tarjeta>
          </aside>

          {/* ------------------------------ La respuesta */}
          <section className="space-y-3">
            {detalle.estado === 'esperando_info' || detalle.estado === 'reestructurada' ? (
              <>
                <div className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-800">
                  <p className="flex items-start gap-2">
                    {detalle.estado === 'esperando_info' ? <Clock size={17} className="mt-px shrink-0" /> : <CheckCircle2 size={17} className="mt-px shrink-0" />}
                    <span className="flex-1">
                      {detalle.estado === 'esperando_info' ? (
                        <>
                          Se pidió información a <b>{c.correo}</b> el {fecha(detalle.solicitud_enviada_at)}
                          {detalle.solicitada_por && ` (${detalle.solicitada_por.nombre} ${detalle.solicitada_por.apellido})`}. Cuando el cliente
                          responda, la consulta se rehará como una nueva y aparecerá en «En cola de la IA».
                        </>
                      ) : (
                        <>
                          El cliente completó la información y la consulta se reestructuró
                          {detalle.reestructurada_en ? (
                            <>
                              {' '}en la{' '}
                              <button onClick={() => irA(detalle.reestructurada_en!)} className="cursor-pointer font-semibold underline">
                                CTC-{detalle.reestructurada_en}
                              </button>
                            </>
                          ) : null}
                          . Responda desde la nueva.
                        </>
                      )}
                    </span>
                  </p>
                  {detalle.solicitud_informacion && (
                    <div className="mt-3 whitespace-pre-wrap rounded-lg bg-white/70 px-3 py-2 text-[0.85rem] leading-relaxed text-slate-700">
                      {detalle.solicitud_informacion}
                    </div>
                  )}
                </div>
                {detalle.respuesta && (
                  <div className="rounded-xl border border-slate-200 bg-white">
                    <p className="border-b border-slate-100 px-5 py-2.5 text-xs font-semibold text-slate-400">
                      Borrador anterior (no se envió)
                    </p>
                    <div className="prose prose-sm max-w-none p-5 opacity-80" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(detalle.respuesta) }} />
                  </div>
                )}
              </>
            ) : enviada ? (
              <>
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  <CheckCircle2 size={18} className="shrink-0" />
                  <span className="flex-1">
                    Enviada a <b>{c.correo}</b> el {fecha(detalle.respondida_at)}
                    {detalle.enviada_por && ` por ${detalle.enviada_por.nombre} ${detalle.enviada_por.apellido}`}.
                    {detalle.firmado_por && <> Firmada electrónicamente por <b>{detalle.firmado_por}</b>.</>}
                  </span>
                  <Boton
                    onClick={() =>
                      abrirEnPestana(
                        () => pdfEnviado(detalle.id),
                        () => setAviso({ tipo: 'error', texto: 'No se pudo abrir el PDF enviado.' })
                      )
                    }
                  >
                    <FileText size={15} /> Ver PDF enviado
                  </Boton>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white">
                  <p className="border-b border-slate-100 px-5 py-2.5 text-xs font-semibold text-slate-400">Respuesta enviada</p>
                  <div className="prose prose-sm max-w-none p-5" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(detalle.respuesta ?? '') }} />
                </div>
              </>
            ) : (
              <>
                {enCola && (
                  <div className="flex items-start gap-2.5 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-700">
                    <Loader2 size={17} className="mt-px shrink-0 animate-spin" />
                    <span className="flex-1">La IA todavía está preparando el borrador. Puede esperar o redactar la respuesta usted mismo.</span>
                    <button onClick={() => abrir(detalle.id)} className="cursor-pointer font-medium underline">Revisar de nuevo</button>
                  </div>
                )}
                {detalle.estado === 'error' && (
                  <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <AlertTriangle size={17} className="mt-px shrink-0" />
                    La IA no pudo generar la respuesta. Redáctela aquí y envíela igual.
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">Respuesta al cliente</p>
                      <p className="text-xs text-slate-500">
                        {detalle.respuesta_ia ? 'Parte del borrador de la IA: revíselo y corríjalo antes de enviar.' : 'Redacte la respuesta.'} El
                        encabezado, los datos del cliente, la consulta y la firma se agregan solos al PDF.
                      </p>
                    </div>
                    {detalle.respuesta_ia && (
                      <Boton variante="texto" onClick={() => setPregunta({ tipo: 'restaurar' })} className="px-2 text-xs">
                        <RotateCcw size={13} /> Restaurar texto de la IA
                      </Boton>
                    )}
                  </div>
                  <div className="p-3">
                    <EditorRichText value={texto} onChange={setTexto} imagenes={false} alto={360} barraArriba={altoBarra} placeholder="Redacte aquí la respuesta para el cliente." />
                  </div>
                </div>

                {/* Acciones, siempre a la vista */}
                <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-16px_rgba(15,23,42,0.25)] backdrop-blur">
                  <p className="mr-auto flex items-center gap-2 text-xs text-slate-500" aria-live="polite">
                    {guardando ? (
                      <><Loader2 size={13} className="animate-spin" /> Guardando…</>
                    ) : sinGuardar ? (
                      <><span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Cambios sin guardar</>
                    ) : guardadoEn ? (
                      <><CheckCircle2 size={13} className="text-emerald-600" /> Guardado a las {guardadoEn.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}</>
                    ) : (
                      <span>{palabras} palabras · Ctrl + S guarda</span>
                    )}
                  </p>
                  <Boton onClick={guardar} disabled={guardando || enviando || !sinGuardar}>
                    <Save size={15} /> Guardar
                  </Boton>
                  {puedeSolicitar && (
                    <Boton
                      onClick={() => {
                        setSolicitud(borradorSolicitud(detalle));
                        setPregunta({ tipo: 'solicitar' });
                      }}
                      disabled={enviando}
                      title="Pedir al cliente un dato que falta"
                    >
                      <HelpCircle size={15} /> Pedir información
                    </Boton>
                  )}
                  <Boton onClick={vistaPrevia} disabled={enviando || vacia}>
                    <Eye size={15} /> Vista previa PDF
                  </Boton>
                  <Boton
                    variante={!detalle.puede_firmar && !detalle.por_firmar_at ? 'principal' : 'secundario'}
                    onClick={() => marcarPorFirmar(!detalle.por_firmar_at)}
                    disabled={enviando || vacia || detalle.estado === 'procesando'}
                    title={detalle.por_firmar_at ? undefined : 'Avisa por correo a Milton Montecé para que la firme'}
                  >
                    {detalle.por_firmar_at ? <><RotateCcw size={15} /> Volver a revisión</> : <><CheckCircle2 size={15} /> Lista para firmar</>}
                  </Boton>
                  <Boton onClick={() => setPregunta({ tipo: 'enviar' })} disabled={enviando || vacia || detalle.estado === 'procesando'}>
                    <Send size={15} /> Enviar sin firma
                  </Boton>
                  {detalle.puede_firmar && (
                    <Boton variante="principal" onClick={() => setPregunta({ tipo: 'firmar' })} disabled={enviando || vacia || detalle.estado === 'procesando'}>
                      <PenLine size={15} /> Firmar y enviar
                    </Boton>
                  )}
                  
                </div>
              </>
            )}

            {/* Aclaraciones del cliente: cada una se responde en su propia pantalla */}
            {detalle.aclaraciones.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white">
                <p className="border-b border-slate-100 px-5 py-2.5 text-xs font-semibold text-slate-400">Aclaraciones del cliente ({detalle.aclaraciones.length})</p>
                <ul className="divide-y divide-slate-100">
                  {[...detalle.aclaraciones].reverse().map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                      <div className="min-w-0 flex-1 basis-64">
                        <p className="text-sm leading-relaxed text-slate-800">{a.pregunta}</p>
                        <p className={`mt-0.5 text-[13px] font-semibold ${ESTADO_ACLARACION[a.estado].clase}`}>{ESTADO_ACLARACION[a.estado].texto}</p>
                      </div>
                      <Boton onClick={() => irAAclaracion({ consulta_id: detalle.id, id: a.id })}>{a.estado === 'enviada' ? 'Ver' : 'Revisar'}</Boton>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {pregunta?.tipo === 'firmar' && (
          <FirmarInforme
            id={detalle.id}
            correo={c.correo}
            respuesta={texto}
            onCancelar={() => setPregunta(null)}
            onListo={async (mensaje) => {
              setPregunta(null);
              await abrir(detalle.id);
              setAviso({ tipo: 'ok', texto: mensaje });
            }}
          />
        )}

        {pregunta?.tipo === 'enviar' && (
          <Confirmar
            titulo="¿Enviar la respuesta al cliente?"
            texto={<>Se generará el informe en PDF y se enviará a <b>{c.correo}</b>. Después ya no se podrá editar.</>}
            aceptar={enviando ? 'Enviando…' : 'Enviar'}
            ocupado={enviando}
            onAceptar={enviar}
            onCancelar={() => setPregunta(null)}
          />
        )}
        {pregunta?.tipo === 'solicitar' && (
          <Confirmar
            titulo="Pedir información al cliente"
            texto={
              <div className="space-y-3">
                <p>
                  Se enviará a <b>{c.correo}</b> a nombre de Milton Montecé, con un botón para responder y su firma. Al final se agrega solo que con esa
                  información se actualiza la consulta para entregarle una respuesta completa.
                </p>
                <textarea
                  value={solicitud}
                  onChange={(e) => setSolicitud(e.target.value)}
                  rows={10}
                  aria-label="Mensaje para el cliente"
                  className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm leading-relaxed text-slate-800 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
                />
              </div>
            }
            aceptar={solicitando ? 'Enviando…' : 'Enviar al cliente'}
            ocupado={solicitando}
            onAceptar={solicitarInformacion}
            onCancelar={() => setPregunta(null)}
          />
        )}
        {pregunta?.tipo === 'restaurar' && (
          <Confirmar
            titulo="¿Restaurar el texto de la IA?"
            texto="Se perderán los cambios que hizo en la respuesta."
            aceptar="Restaurar"
            peligro
            onAceptar={() => {
              setTexto(detalle.respuesta_ia ?? '');
              setPregunta(null);
            }}
            onCancelar={() => setPregunta(null)}
          />
        )}
        {pregunta?.tipo === 'salir' && (
          <Confirmar
            titulo="Tiene cambios sin guardar"
            texto="Si sale ahora, se pierden los cambios de esta respuesta."
            aceptar="Salir sin guardar"
            peligro
            onAceptar={() => salir(pregunta.destino)}
            onCancelar={() => setPregunta(null)}
          />
        )}
      </div>
    );
  }

  // ================================================================ Lista
  const secciones = [
    { id: 'consultas' as const, texto: 'Consultas', n: conteo.por_revisar },
    { id: 'aclaraciones' as const, texto: 'Aclaraciones', n: pendientes?.length ?? 0 },
  ];
  const enAclaraciones = lugar.seccion === 'aclaraciones';

  return (
    <div className="mx-auto max-w-350 space-y-5">
      {/* Encabezado */}
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">Consultorías</h1>
        <button
          type="button"
          onClick={() => void (enAclaraciones ? actualizarPendientes() : cargarLista())}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 transition hover:border-slate-300 hover:text-slate-900 disabled:opacity-60"
        >
          <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
        </button>
      </div>

      {/* Dos secciones separadas: lo que preguntan por primera vez y las dudas sobre una respuesta ya enviada */}
      <nav aria-label="Secciones de Consultorías" className="flex gap-7 border-b border-slate-200">
        {secciones.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-current={lugar.seccion === x.id ? 'page' : undefined}
            onClick={() => {
              setAviso(null);
              onLugar({ seccion: x.id, aclaracion: null });
            }}
            className={`-mb-px cursor-pointer border-b-2 pb-3 text-[15px] font-semibold transition ${lugar.seccion === x.id ? 'border-brand-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-900'}`}
          >
            {x.texto}
            {x.n > 0 && <span className="ml-2 text-sm font-semibold tabular-nums text-brand-700">{x.n}<span className="sr-only"> por revisar</span></span>}
          </button>
        ))}
      </nav>

      {avisoHtml}
      {dialogoBorrar}

      {enAclaraciones ? (
        <ListaAclaraciones pendientes={pendientes} error={errorPendientes} onAbrir={(a) => { setAviso(null); onLugar({ seccion: 'aclaraciones', aclaracion: { id: a.id, consulta_id: a.consulta_id } }); }} onReintentar={() => void actualizarPendientes()} />
      ) : (
        <>
          {/* Filtros */}
          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-2 md:flex-row md:flex-wrap md:items-center">
            <div className="flex max-w-full overflow-x-auto rounded-lg bg-slate-100 p-1">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    setFiltro(f.id);
                    setSoloEspecialista(false);
                  }}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${filtro === f.id && !soloEspecialista ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  {f.texto} {conteo[f.id] > 0 && <span className="text-slate-400">{conteo[f.id]}</span>}
                </button>
              ))}
              {especialista > 0 && (
                <button
                  onClick={() => {
                    setFiltro('todas');
                    setSoloEspecialista(true);
                  }}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${soloEspecialista ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  Para especialista <span className="text-slate-400">{especialista}</span>
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2 md:flex-1 md:basis-96 md:flex-row">
              <div className="relative flex-1">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por cliente, empresa, correo o número"
                  aria-label="Buscar consultas"
                  className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
                />
              </div>
              <div className="md:w-48">
                <span id="filtro-tipo" className="sr-only">Filtrar por tipo</span>
                <ListaDesplegable
                  labelledBy="filtro-tipo"
                  opciones={[{ valor: '', texto: 'Todos los tipos' }, ...Object.entries(TIPOS).map(([k, v]) => ({ valor: k, texto: v }))]}
                  value={tipoFiltro}
                  onChange={setTipoFiltro}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-brand-500"
                />
              </div>
            </div>
          </div>

          {/* Lista */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {filtro === 'por_revisar' && !cargando && visibles.length > 0 && (
              <p className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-500">Ordenadas de la más antigua a la más reciente.
                {atrasadas > 0 && <span className="font-medium text-rose-600"> {atrasadas === 1 ? '1 lleva' : `${atrasadas} llevan`} más de 2 días en espera.</span>}
              </p>
            )}

            {cargando ? (
              <ul aria-label="Cargando">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="flex animate-pulse gap-4 border-b border-slate-100 px-4 py-4 last:border-0">
                    <div className="h-4 w-16 rounded bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-1/3 rounded bg-slate-100" />
                      <div className="h-3 w-2/3 rounded bg-slate-100" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : errorLista ? (
              <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                <AlertTriangle className="text-rose-500" />
                <p className="text-sm text-slate-600">{errorLista}</p>
                <Boton onClick={cargarLista}><RefreshCw size={15} /> Reintentar</Boton>
              </div>
            ) : visibles.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
                <Inbox className="text-slate-300" size={32} />
                <p className="text-sm font-medium text-slate-600">
                  {busqueda || tipoFiltro || soloEspecialista ? 'Ninguna consulta coincide con la búsqueda.' : filtro === 'por_revisar' ? 'No hay consultas por revisar. ¡Todo al día!' : 'No hay consultas en esta lista.'}
                </p>
                {(busqueda || tipoFiltro || soloEspecialista) && (
                  <button onClick={() => { setBusqueda(''); setTipoFiltro(''); setSoloEspecialista(false); }} className="cursor-pointer text-sm text-brand-600 hover:underline">
                    Quitar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] text-left">
                  <thead className="border-b border-slate-100 bg-slate-50/60 text-xs text-slate-500">
                    <tr>
                      <th scope="col" className="whitespace-nowrap px-5 py-3 font-medium">N.º</th>
                      <th scope="col" className="whitespace-nowrap px-5 py-3 font-medium">Cliente</th>
                      <th scope="col" className="whitespace-nowrap px-5 py-3 font-medium">Consulta</th>
                      <th scope="col" className="whitespace-nowrap px-5 py-3 font-medium">Recibida</th>
                      <th scope="col" className="whitespace-nowrap px-5 py-3 font-medium">Estado</th>
                      <th scope="col" className="px-5 py-3"><span className="sr-only">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {visibles.map((c) => {
                      const extracto = c.asunto || c.consulta || '';
                      const notas = [
                        c.tipo ? TIPOS[c.tipo] ?? c.tipo : null,
                        (c.aclaraciones_por_revisar ?? 0) > 0
                          ? `${c.aclaraciones_por_revisar} ${c.aclaraciones_por_revisar === 1 ? 'aclaración' : 'aclaraciones'} por responder`
                          : null,
                        c.consulta_origen_id ? `Reestructura la CTC-${c.consulta_origen_id}` : null,
                      ].filter(Boolean);
                      const paraEspecialista = c.requiere_especialista && !CERRADAS.includes(c.estado);
                      return (
                        <tr key={c.id} className="group align-top transition-colors hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-5 py-4 font-semibold tabular-nums text-slate-700">CTC-{c.id}</td>
                          <td className="px-5 py-4">
                            <p className="max-w-52 truncate font-medium text-slate-900">{c.consultante?.nombres}</p>
                            <p className="max-w-52 truncate text-xs text-slate-500">{c.consultante?.empresa}</p>
                          </td>
                          <td className="px-5 py-4">
                            <button
                              type="button"
                              onClick={() => abrir(c.id)}
                              disabled={abriendo !== null}
                              className="block max-w-xl cursor-pointer text-left text-slate-800 group-hover:text-brand-700"
                            >
                              <span className="line-clamp-2">{extracto || '—'}</span>
                            </button>
                            {(notas.length > 0 || paraEspecialista) && (
                              <p className="mt-1 text-xs text-slate-500">
                                {notas.join(' · ')}
                                {paraEspecialista && <span className="text-rose-600">{notas.length ? ' · ' : ''}Sugerida para especialista</span>}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4">
                            {c.estado === 'enviada' ? (
                              <span className="block" title={`Recibida el ${fecha(c.created_at)}. Enviada el ${fecha(c.respondida_at)}`}>
                                <span className="block text-[13px] tabular-nums text-slate-700">{fechaCorta(c.created_at)}</span>
                                <span className="block text-xs text-slate-500">Enviada {hace(c.respondida_at)}</span>
                              </span>
                            ) : c.estado === 'esperando_info' || c.estado === 'reestructurada' ? (
                              <span className="block" title={`Recibida el ${fecha(c.created_at)}`}>
                                <span className="block text-[13px] tabular-nums text-slate-700">{fechaCorta(c.created_at)}</span>
                                <span className="block text-xs text-slate-500">{hace(c.created_at)}</span>
                              </span>
                            ) : (
                              <Espera desde={c.created_at} />
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4"><Insignia c={c} /></td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => abrir(c.id)}
                                disabled={abriendo !== null}
                                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {abriendo === c.id ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
                                {coincide(c, 'por_revisar') ? 'Revisar' : 'Ver'}
                              </button>
                              {esAdmin && (
                                <button
                                  type="button"
                                  onClick={() => setBorrar({ id: c.id, cliente: c.consultante?.nombres ?? '' })}
                                  title="Borrar consulta"
                                  aria-label={`Borrar la consulta CTC-${c.id}`}
                                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ConsultasTributarias;
