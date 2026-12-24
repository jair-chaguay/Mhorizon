import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { FileKey, Loader2, PenLine, ShieldCheck } from 'lucide-react';
import api from '../../../../api/axios';
import { abrirFirma } from './firmaElectronica';

type Props = {
  id: number;
  correo: string;
  respuesta: string;
  onListo: (mensaje: string) => void;
  onCancelar: () => void;
};

// Ventana para firmar el informe con el .p12 y enviarlo al cliente
const FirmarInforme: React.FC<Props> = ({ id, correo, respuesta, onListo, onCancelar }) => {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [clave, setClave] = useState('');
  const [paso, setPaso] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const ocupado = paso !== '';

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !ocupado && onCancelar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ocupado, onCancelar]);

  const firmar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archivo || !clave || ocupado) return;
    setError('');
    try {
      setPaso('Abriendo su firma…');
      const firma = await abrirFirma(archivo, clave);
      setPaso('Preparando el informe…');
      const { data } = await api.post(`/consultas-tributarias/${id}/firma/preparar`, { respuesta, certificados: firma.certificados });
      setPaso('Firmando y enviando…');
      const { data: r } = await api.post(`/consultas-tributarias/${id}/firma/enviar`, {
        token: data.token,
        firma: firma.firmar(data.atributos),
      });
      setClave('');
      onListo(r.message || 'Informe firmado y enviado al cliente.');
    } catch (err) {
      const delServidor = axios.isAxiosError(err) ? err.response?.data?.message : null;
      setError(
        axios.isAxiosError(err)
          ? String(delServidor || 'No se pudo firmar el informe. Intente de nuevo.')
          : err instanceof Error
            ? err.message
            : 'No se pudo firmar el informe.'
      );
      setPaso('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => !ocupado && onCancelar()}>
      <form
        onSubmit={firmar}
        role="dialog"
        aria-modal="true"
        aria-labelledby="firmar-titulo"
        autoComplete="off"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="firmar-titulo" className="text-base font-semibold text-slate-800">Firmar y enviar el informe</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          El informe CTC-{id} se firmará a nombre de Milton Montecé y se enviará a <b>{correo}</b>. Después ya no se podrá editar.
        </p>

        <div className="mt-5">
          <span className="text-sm font-medium text-slate-700">Archivo de firma (.p12 o .pfx)</span>
          <input
            ref={input}
            type="file"
            accept=".p12,.pfx"
            hidden
            onChange={(e) => {
              setArchivo(e.target.files?.[0] ?? null);
              setError('');
            }}
          />
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={ocupado}
            className="mt-1.5 flex w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm text-slate-700 transition hover:border-brand-500 disabled:opacity-60"
          >
            <FileKey size={16} className="shrink-0 text-slate-400" />
            <span className="truncate">{archivo ? archivo.name : 'Elegir archivo'}</span>
          </button>
        </div>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          Contraseña de la firma
          <input
            type="password"
            value={clave}
            onChange={(e) => {
              setClave(e.target.value);
              setError('');
            }}
            disabled={ocupado}
            autoComplete="new-password"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
          />
        </label>

        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <ShieldCheck size={15} className="mt-px shrink-0 text-emerald-600" />
          El archivo y la contraseña se usan solo en esta computadora: no se envían ni se guardan.
        </p>

        {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            disabled={ocupado}
            className="cursor-pointer rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-700 transition hover:border-brand-500 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!archivo || !clave || ocupado}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {ocupado ? <Loader2 size={15} className="animate-spin" /> : <PenLine size={15} />}
            {paso || 'Firmar y enviar'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default FirmarInforme;