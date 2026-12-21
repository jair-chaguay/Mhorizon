/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { Check, Loader2, Paperclip, Plus, Trash2, Upload } from 'lucide-react';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { Campo } from '../PiezasFormulario';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';

const PLANTILLAS = [
  { valor: '', texto: 'Sin plantilla: subir archivos libres' },
  { valor: 'IVA', texto: 'Declaración de IVA' },
  { valor: 'RENTA', texto: 'Impuesto a la Renta' },
  { valor: 'RETENCION', texto: 'Retenciones en la Fuente' },
  { valor: 'ATS', texto: 'Anexo Transaccional (ATS)' },
  { valor: 'ESTADOS FINANCIEROS', texto: 'Estados Financieros' },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  targetId?: number | null;
  uploadType: 'archivo' | 'obligacion';
  tipoImpuesto?: string;
  onSuccess: () => void;
}

interface SlotDef {
  name: string;
  required: boolean;
}

interface ExtraFile {
  id: string;
  name: string;
  file: File | null;
}

const getSlotsForImpuesto = (tipo: string = ''): SlotDef[] => {
  const t = tipo.toUpperCase();

  if (t.includes('IVA')) {
    return [
      { name: 'Formulario de declaración, Anexo o Informe de presentación', required: true },
      { name: 'Cruce saldos contables vs declaración', required: true },
      { name: 'Cruce ingresos declaración vs estado de resultados', required: true },
      { name: 'Cruce facturación electrónica vs formulario de declaración', required: true },
      { name: 'Reporte retenciones en la fuente electrónicas vs formulario de declaración', required: true },
      { name: 'Otros papeles de trabajo', required: false },
    ];
  }
  if (t.includes('ANEXO TRANSACCIONAL') || t.includes('ATS')) {
    return [
      { name: 'Formulario de declaración, Anexo o Informe de presentación', required: true },
      { name: 'Cruce ATS vs declaraciones', required: true },
      { name: 'Otros papeles de trabajo', required: false },
    ];
  }
  if (t.includes('RETENCION')) {
    return [
      { name: 'Formulario de declaración, Anexo o Informe de presentación', required: true },
      { name: 'Cruce saldos contables vs declaración', required: true },
      { name: 'Cruce retenciones en la fuente electrónicas vs formulario de declaración', required: true },
      { name: 'Otros papeles de trabajo', required: false },
    ];
  }
  if (t.includes('RENTA')) {
    return [
      { name: 'Formulario de declaración, Anexo o informe de presentación', required: true },
      { name: 'Estados financieros', required: true },
      { name: 'Mapeo', required: true },
      { name: 'Conciliación tributaria', required: true },
      { name: 'Cruce de ingresos estados financieros vs formulario de impuesto a la renta', required: true },
      { name: 'Impuestos diferidos', required: false },
      { name: 'Otros papeles de trabajo', required: false },
    ];
  }
  if (t.includes('ESTADOS FINANCIEROS')) {
    return [
      { name: 'Estados financieros', required: true },
      { name: 'Acta de junta de accionistas', required: true },
      { name: 'Informe de Gerente General', required: true },
      { name: 'Informe de auditoria', required: false },
      { name: 'Informe de comisario', required: false },
      { name: 'Otros papeles de trabajo', required: false },
    ];
  }

  return [
    { name: 'Formulario de declaración, Anexo o informe de presentación', required: true },
    { name: 'Otros papeles de trabajo', required: false },
  ];
};

const ModalSubirArchivo: React.FC<Props> = ({ isOpen, onClose, uploadType, targetId, tipoImpuesto, onSuccess }) => {
  const [observacion, setObservacion] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // NUEVO: Estado para saber si el usuario eligió una plantilla manual en la biblioteca
  const [plantillaSeleccionada, setPlantillaSeleccionada] = useState<string>('');

  const [slotFiles, setSlotFiles] = useState<Record<string, File>>({});
  const [extraFiles, setExtraFiles] = useState<ExtraFile[]>([]);

  useEffect(() => {
    if (isOpen) {
      setSlotFiles({});
      setObservacion('');
      setPlantillaSeleccionada('');
      setError(null);
      
      // Si es repositorio libre, iniciamos con un recuadro vacío por defecto
      if (uploadType === 'archivo') {
        setExtraFiles([{ id: Date.now().toString(), name: '', file: null }]);
      } else {
        setExtraFiles([]);
      }
    }
  }, [isOpen, uploadType]);

  if (!isOpen) return null;

  const slots = uploadType === 'obligacion' 
    ? getSlotsForImpuesto(tipoImpuesto) 
    : (plantillaSeleccionada ? getSlotsForImpuesto(plantillaSeleccionada) : []);

  const handleSlotFileChange = (slotName: string, file: File | undefined) => {
    if (file) setSlotFiles(prev => ({ ...prev, [slotName]: file }));
  };

  const addExtraFileSlot = () => {
    setExtraFiles(prev => [...prev, { id: Date.now().toString(), name: '', file: null }]);
  };

  const updateExtraFile = (id: string, field: 'name' | 'file', value: any) => {
    setExtraFiles(prev => prev.map(ef => ef.id === id ? { ...ef, [field]: value } : ef));
  };

  const removeExtraFileSlot = (id: string) => {
    setExtraFiles(prev => prev.filter(ef => ef.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!targetId) {
      setError('No se encontró la carpeta de destino. Cierre esta ventana y vuelva a intentarlo.');
      return;
    }

    try {
      setIsSubmitting(true);

      if (uploadType === 'obligacion') {
        // VERIFICACIÓN DE OBLIGACIÓN FORMAL (Con ID)
        const missing = slots.filter(s => s.required && !slotFiles[s.name]);
        if (missing.length > 0) {
          setError(`Faltan documentos obligatorios: ${missing.map(m => m.name).join('; ')}.`);
          setIsSubmitting(false);
          return;
        }

        const formData = new FormData();
        if (observacion) formData.append('observacion_cliente', observacion);
        formData.append('obligacion_id', targetId.toString());

        Object.keys(slotFiles).forEach((slotName) => {
          formData.append('archivos[]', slotFiles[slotName]);
          formData.append('nombres_slots[]', slotName);
        });

        extraFiles.forEach((ef, index) => {
          if (ef.file) {
            formData.append('archivos[]', ef.file);
            formData.append('nombres_slots[]', ef.name.trim() || `Documento Adicional ${index + 1}`);
          }
        });

        await api.post('/biblioteca/upload-obligacion', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

      } else {
        // LÓGICA DE REPOSITORIO (Incluyendo validación de plantilla)
        const filesToUpload: { file: File, finalName: string }[] = [];

        // 1. Si eligió plantilla, verificamos que cumpla los requisitos
        if (plantillaSeleccionada) {
          const missing = slots.filter(s => s.required && !slotFiles[s.name]);
          if (missing.length > 0) {
            setError(`Faltan documentos obligatorios de la plantilla: ${missing.map(m => m.name).join('; ')}.`);
            setIsSubmitting(false);
            return;
          }
          Object.keys(slotFiles).forEach((slotName) => {
            filesToUpload.push({ file: slotFiles[slotName], finalName: slotName });
          });
        }

        // 2. Agregamos los archivos extras / libres
        extraFiles.forEach((ef, index) => {
          if (ef.file) {
            filesToUpload.push({ file: ef.file, finalName: ef.name.trim() || `Documento Libre ${index + 1}` });
          }
        });

        if (filesToUpload.length === 0) {
          setError('Adjunte al menos un archivo.');
          setIsSubmitting(false);
          return;
        }

        // 3. Enviamos los archivos a la carpeta general, manteniendo el nombre del slot en la observación
        const uploadPromises = filesToUpload.map(item => {
          const formData = new FormData();
          
          let finalObs = observacion;
          if (item.finalName) {
            finalObs = `[${item.finalName}] ${observacion ? '- ' + observacion : ''}`;
          }

          if (finalObs) formData.append('observacion_cliente', finalObs);
          formData.append('subcarpeta_id', targetId.toString());
          formData.append('archivo', item.file);
          
          return api.post('/biblioteca/upload-documento', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        });

        await Promise.all(uploadPromises);
      }

      onSuccess();
      onClose();
    } catch (error: any) {
      console.error(error.response?.data);
      setError(error.response?.data?.message || 'No se pudieron subir los archivos. Intente de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const elegirPlantilla = (valor: string) => {
    setPlantillaSeleccionada(valor);
    setSlotFiles({});
    // Con plantilla se vacían los archivos libres; sin plantilla queda un espacio libre
    setExtraFiles(valor !== '' ? [] : [{ id: Date.now().toString(), name: '', file: null }]);
  };

  const botonAdjuntar = (listo: boolean) =>
    `inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition has-focus-visible:ring-2 has-focus-visible:ring-brand-600/30 ${
      listo ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-600 hover:text-brand-700'
    }`;

  return (
    <Dialogo
      id="modal-subir-archivo"
      etiqueta={uploadType === 'obligacion' ? 'Obligación tributaria' : 'Biblioteca operativa'}
      titulo={uploadType === 'obligacion' ? `Subir anexos: ${tipoImpuesto ?? ''}` : 'Subir archivos'}
      descripcion={uploadType === 'obligacion' ? 'Adjunte los documentos de la obligación. Los marcados como obligatorios son necesarios para guardarla.' : 'Adjunte uno o varios documentos a esta carpeta.'}
      onClose={onClose}
      onSubmit={handleSubmit}
      ocupado={isSubmitting}
      ancho="xl"
      pie={
        <>
          <button type="button" onClick={onClose} disabled={isSubmitting} className={BOTON_SECUNDARIO}>Cancelar</button>
          <button type="submit" disabled={isSubmitting} className={BOTON_PRIMARIO}>
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            {isSubmitting ? 'Subiendo…' : 'Subir archivos'}
          </button>
        </>
      }
    >
      {error && <Aviso>{error}</Aviso>}

      {uploadType === 'archivo' && (
        <Campo etiqueta="Plantilla de obligación" id="subir-plantilla-etiqueta" opcional ayuda="Con una plantilla se piden los documentos de esa obligación.">
          <ListaDesplegable labelledBy="subir-plantilla-etiqueta" opciones={PLANTILLAS} value={plantillaSeleccionada} onChange={elegirPlantilla} className={CAMPO} />
        </Campo>
      )}

      <div>
        <p className="mb-2 text-xs font-medium text-slate-600">{slots.length > 0 ? 'Documentos de la plantilla' : 'Documentos'}</p>
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {slots.map((slot) => {
            const archivo = slotFiles[slot.name];
            return (
              <li key={slot.name} className="flex items-center gap-3 px-4 py-3">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${archivo ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                  {archivo ? <Check size={15} /> : <Paperclip size={15} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium leading-snug text-slate-900">
                    {slot.name}
                    {slot.required ? <span className="font-normal text-slate-400"> · obligatorio</span> : <span className="font-normal text-slate-400"> · opcional</span>}
                  </span>
                  {archivo && <span className="block truncate text-xs text-slate-500">{archivo.name}</span>}
                </span>
                <label className={botonAdjuntar(!!archivo)}>
                  {archivo ? 'Cambiar' : 'Adjuntar'}
                  <input type="file" className="sr-only" accept=".pdf,.xls,.xlsx,.doc,.docx" onChange={(e) => handleSlotFileChange(slot.name, e.target.files?.[0])} />
                </label>
              </li>
            );
          })}

          {extraFiles.map((ef) => (
            <li key={ef.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ef.file ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                {ef.file ? <Check size={15} /> : <Paperclip size={15} />}
              </span>
              <span className="min-w-0 flex-1">
                <input
                  type="text"
                  aria-label="Nombre del documento"
                  placeholder={slots.length > 0 ? 'Nombre del anexo adicional' : 'Nombre del documento'}
                  value={ef.name}
                  onChange={(e) => updateExtraFile(ef.id, 'name', e.target.value)}
                  className="w-full rounded-md border border-transparent px-1.5 py-1 text-[13px] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-200 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                />
                {ef.file && <span className="block truncate px-1.5 text-xs text-slate-500">{ef.file.name}</span>}
              </span>
              <label className={botonAdjuntar(!!ef.file)}>
                {ef.file ? 'Cambiar' : 'Adjuntar'}
                <input type="file" className="sr-only" accept=".pdf,.xls,.xlsx,.doc,.docx" onChange={(e) => updateExtraFile(ef.id, 'file', e.target.files?.[0])} />
              </label>
              {(slots.length > 0 || extraFiles.length > 1) && (
                <button type="button" onClick={() => removeExtraFileSlot(ef.id)} aria-label="Quitar este documento" title="Quitar" className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
        <button type="button" onClick={addExtraFileSlot} className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-semibold text-brand-700 transition hover:bg-brand-50">
          <Plus size={15} /> {slots.length > 0 ? 'Agregar un documento opcional' : 'Agregar otro documento'}
        </button>
      </div>

      <Campo etiqueta="Observación para el cliente" htmlFor="subir-observacion" opcional ayuda="El cliente la ve en su Portal Cliente junto al archivo.">
        <textarea id="subir-observacion" rows={2} value={observacion} onChange={(e) => setObservacion(e.target.value)} className={`${CAMPO} resize-y`} />
      </Campo>
    </Dialogo>
  );
};

export default ModalSubirArchivo;
