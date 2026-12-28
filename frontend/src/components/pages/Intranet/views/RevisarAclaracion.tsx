import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import axios from 'axios';
import DOMPurify from 'dompurify';
import { ArrowLeft, ChevronDown, FileText, Loader2, RotateCcw, Send } from 'lucide-react';
import api from '../../../../api/axios';
import { fechaHora, hace, iaTrabajando, type Aclaracion, type RefAclaracion } from '../aclaraciones';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';
import { abrirEnPestana, muestraPdfDentro, pdfEnviado } from '../pdf';
import { VisorPdf } from '../VisorPdf';

interface Detalle {
  id: number;
  asunto: string | null;
  consulta: string;
  respuesta: string | null;
  respondida_at: string | null;
  documento: string | null;
  consultante: { nombres: string; empresa: string; correo: string };
  aclaraciones: Aclaracion[];
}

const mensajeError = (e: unknown, porDefecto: string) => (axios.isAxiosError(e) && e.response?.data?.message ? String(e.response.data.message) : porDefecto);

// Información de apoyo que se abre solo si hace falta
const Apoyo = ({ titulo, abierto, children }: { titulo: string; abierto?: boolean; children: ReactNode }) => (
  <details open={abierto} className="group border-b border-slate-200 last:border-0">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-sm font-semibold text-slate-800 transition hover:text-brand-700 [&::-webkit-details-marker]:hidden">
      {titulo}
      <ChevronDown size={16} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
    </summary>
    <div className="pb-5 text-sm leading-relaxed text-slate-600">{children}</div>
  </details>
);

// Una sola aclaración: la pregunta y su respuesta. Lo que se escribe se guarda solo; al cliente no le llega nada hasta "Enviar al cliente".
export const RevisarAclaracion = ({ aclaracion, onVolver, onEnviada, onVerConsulta }: { aclaracion: RefAclaracion; onVolver: () => void; onEnviada: (mensaje: string) => void; onVerConsulta: (id: number) => void }) => {
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [guardado, setGuardado] = useState<'no' | 'guardando' | 'si' | 'error'>('no');
  const [manual, setManual] = useState(false);
  const [mio, setMio] = useState<string | null>(null); // lo que había escrito antes de volver al borrador de la IA
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [verPdf, setVerPdf] = useState(false);
  const cerrarPdf = useCallback(() => setVerPdf(false), []);

  const ruta = `/consultas-tributarias/${aclaracion.consulta_id}`;
  const rutaAclaracion = `${ruta}/aclaraciones/${aclaracion.id}`;
  const a = detalle?.aclaraciones.find((x) => x.id === aclaracion.id);

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get(ruta);
      const actual = (data as Detalle).aclaraciones.find((x) => x.id === aclaracion.id);
      if (!actual) throw new Error('sin aclaración');
      setDetalle(data);
      // Si la persona ya está escribiendo, el borrador que llega de la IA no reemplaza su texto
      setTexto((t) => t || (actual.respuesta ?? actual.respuesta_ia ?? ''));
      setError(null);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo abrir la aclaración.'));
    }
  }, [ruta, aclaracion.id]);

  useEffect(() => {
    void cargar();
    document.querySelector('main')?.scrollTo({ top: 0 });
  }, [cargar]);

  // Mientras la IA prepara el borrador, se revisa cada 10 segundos si ya está listo
  const esperando = !!a && iaTrabajando(a.estado);
  useEffect(() => {
    if (!esperando) return;
    const t = setInterval(() => void cargar(), 10_000);
    return () => clearInterval(t);
  }, [esperando, cargar]);

  // Guardado automático: un momento después de dejar de escribir y al salir de la pantalla
  const pendiente = useRef<string | null>(null);
  const guardar = useCallback(async () => {
    const valor = pendiente.current;
    if (valor === null || !valor.trim()) return;
    pendiente.current = null;
    setGuardado('guardando');
    try {
      await api.put(rutaAclaracion, { respuesta: valor });
      setGuardado((g) => (g === 'guardando' ? 'si' : g));
    } catch {
      pendiente.current ??= valor;
      setGuardado('error');
    }
  }, [rutaAclaracion]);
  useEffect(() => {
    if (pendiente.current === null) return;
    const t = setTimeout(() => void guardar(), 1200);
    return () => clearTimeout(t);
  }, [texto, guardar]);
  useEffect(() => () => void guardar(), [guardar]);

  const escribir = (valor: string) => {
    pendiente.current = valor;
    setGuardado('no');
    setTexto(valor);
  };

  const enviar = async () => {
    setEnviando(true);
    pendiente.current = null;
    try {
      const { data } = await api.post(`${rutaAclaracion}/enviar`, { respuesta: texto });
      onEnviada(data.message || 'Aclaración enviada al cliente.');
    } catch (e) {
      setConfirmar(false);
      setError(mensajeError(e, 'No se pudo enviar la aclaración. Intente de nuevo.'));
    } finally {
      setEnviando(false);
    }
  };

  const volver = (
    <button type="button" onClick={onVolver} className="-ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-1 py-1 text-sm text-slate-500 transition hover:text-brand-700">
      <ArrowLeft size={16} /> Aclaraciones
    </button>
  );

  if (!detalle || !a) {
    return (
      <div className="mx-auto max-w-280 space-y-5">
        {volver}
        {error ? <Aviso>{error}</Aviso> : <p className="py-14 text-center text-sm text-slate-500" role="status">Abriendo la aclaración…</p>}
      </div>
    );
  }

  const c = detalle.consultante;
  const anteriores = detalle.aclaraciones.filter((x) => x.estado === 'enviada' && x.id !== a.id);
  const enviada = a.estado === 'enviada';
  const corta = texto.trim().length < 20;

  return (
    <div className="mx-auto max-w-280 space-y-5">
      {volver}
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">{c.nombres}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {c.empresa} · CTC-{detalle.id} · <span title={fechaHora(a.created_at)}>Recibida {hace(a.created_at)}</span>
        </p>
      </div>
      {error && <Aviso>{error}</Aviso>}

      <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-5 sm:p-6">
            <h2 className="text-[13px] font-medium text-slate-500">Pregunta del cliente</h2>
            <p className="mt-1.5 whitespace-pre-wrap text-base leading-relaxed text-slate-900">{a.pregunta}</p>
          </div>

          <div className="p-5 sm:p-6">
            {enviada ? (
              <>
                <h2 className="text-[13px] font-medium text-slate-500">
                  Respuesta enviada el {fechaHora(a.respondida_at)}
                  {a.enviada_por && ` por ${a.enviada_por.nombre} ${a.enviada_por.apellido}`}
                </h2>
                <p className="mt-1.5 whitespace-pre-wrap text-[0.95rem] leading-relaxed text-slate-800">{a.respuesta}</p>
              </>
            ) : esperando && !texto && !manual ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <Loader2 size={22} className="animate-spin text-sky-700 motion-reduce:animate-none" />
                <p className="text-sm font-medium text-slate-800" role="status">La IA está preparando el borrador</p>
                <p className="max-w-sm text-[13px] leading-relaxed text-slate-500">Aparecerá aquí cuando esté listo. El cliente todavía no recibe nada.</p>
                <button type="button" onClick={() => setManual(true)} className={`${BOTON_SECUNDARIO} mt-1`}>Redactar sin la IA</button>
              </div>
            ) : (
              <>
                <div className="flex min-h-6 items-baseline justify-between gap-4">
                  <label htmlFor="respuesta-aclaracion" className="text-[13px] font-medium text-slate-500">
                    {a.respuesta_ia && texto === a.respuesta_ia ? 'Borrador de la IA, revíselo antes de enviar' : 'Su respuesta'}
                  </label>
                  {a.respuesta_ia && (texto !== a.respuesta_ia || mio) && (
                    <button
                      type="button"
                      onClick={() => {
                        const restaurar = texto !== a.respuesta_ia;
                        setMio(restaurar ? texto : null);
                        escribir(restaurar ? a.respuesta_ia! : mio!);
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-[13px] text-slate-500 transition hover:text-brand-700"
                    >
                      <RotateCcw size={13} /> {texto !== a.respuesta_ia ? 'Volver al borrador de la IA' : 'Recuperar mi texto'}
                    </button>
                  )}
                </div>
                <textarea
                  id="respuesta-aclaracion"
                  value={texto}
                  onChange={(e) => escribir(e.target.value)}
                  rows={10}
                  placeholder="Escriba la respuesta. El saludo y la firma se agregan solos."
                  className={`${CAMPO} field-sizing-content mt-2 max-h-[60vh] min-h-56 resize-y !px-4 !py-3 !text-[0.95rem] leading-relaxed`}
                />
                {(a.fuera_de_tema || a.resumen_ia) && (
                  <p className="mt-3 text-[13px] leading-relaxed text-slate-500">
                    <span className="font-medium text-slate-700">Nota de la IA:</span> {a.fuera_de_tema && 'parece un tema nuevo, que convendría enviar como otra consulta. '}
                    {a.resumen_ia}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <p className={`text-[13px] ${guardado === 'error' ? 'text-rose-700' : 'text-slate-500'}`} aria-live="polite">
                    {guardado === 'guardando' ? 'Guardando…' : guardado === 'si' ? 'Cambios guardados' : guardado === 'error' ? 'No se pudo guardar. Revise su conexión.' : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmar(true)}
                    disabled={corta || a.estado === 'procesando'}
                    title={a.estado === 'procesando' ? 'La IA todavía está trabajando en esta aclaración' : undefined}
                    className={`${BOTON_PRIMARIO} w-full sm:w-auto`}
                  >
                    <Send size={15} /> Enviar al cliente
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        <aside aria-label="Información de apoyo" className="border-t border-slate-200 lg:border-t-0">
          {detalle.documento && (
            <button
              type="button"
              onClick={() => (muestraPdfDentro() ? setVerPdf(true) : void abrirEnPestana(() => pdfEnviado(detalle.id), () => setError('No se pudo abrir el PDF.')))}
              className={`${BOTON_SECUNDARIO} mb-2 mt-5 w-full lg:mt-0`}
            >
              <FileText size={15} /> Ver el PDF enviado al cliente
            </button>
          )}
          <Apoyo titulo="Consulta original" abierto>
            {detalle.asunto && <p className="mb-1 font-medium text-slate-800">{detalle.asunto}</p>}
            <p className="whitespace-pre-wrap">{detalle.consulta}</p>
          </Apoyo>
          <Apoyo titulo="Respuesta que recibió">
            <div className="prose prose-sm max-w-none text-slate-600" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(detalle.respuesta ?? '') }} />
          </Apoyo>
          {anteriores.length > 0 && (
            <Apoyo titulo={`Aclaraciones anteriores (${anteriores.length})`}>
              <ul className="space-y-4">
                {anteriores.map((x) => (
                  <li key={x.id}>
                    <p className="font-medium text-slate-800">{x.pregunta}</p>
                    <p className="mt-1 whitespace-pre-wrap">{x.respuesta}</p>
                  </li>
                ))}
              </ul>
            </Apoyo>
          )}
          <button type="button" onClick={() => onVerConsulta(detalle.id)} className="mt-4 cursor-pointer text-sm font-semibold text-brand-700 hover:underline">
            Abrir la consulta completa
          </button>
        </aside>
      </div>

      {verPdf && <VisorPdf titulo={`CTC-${detalle.id}: PDF enviado al cliente`} obtener={() => pdfEnviado(detalle.id)} onClose={cerrarPdf} />}

      {confirmar && (
        <Dialogo
          titulo="¿Enviar esta respuesta?"
          ancho="md"
          ocupado={enviando}
          onClose={() => setConfirmar(false)}
          pie={
            <>
              <button type="button" onClick={() => setConfirmar(false)} disabled={enviando} className={BOTON_SECUNDARIO}>Seguir editando</button>
              <button type="button" autoFocus onClick={() => void enviar()} disabled={enviando} className={BOTON_PRIMARIO}>
                {enviando && <Loader2 size={15} className="animate-spin" />} {enviando ? 'Enviando…' : 'Enviar al cliente'}
              </button>
            </>
          }
        >
          <p className="text-sm leading-relaxed text-slate-600">
            Le llegará a <b className="font-semibold text-slate-800 [overflow-wrap:anywhere]">{c.correo}</b> en el mismo correo donde recibió la respuesta de su consulta, con el saludo y la firma. Después ya no se podrá editar.
          </p>
        </Dialogo>
      )}
    </div>
  );
};
