/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { Loader2, Plus } from 'lucide-react';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { Campo, Interruptor } from '../PiezasFormulario';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';
import { MESES, TIPOS_OBLIGACION } from '../obligaciones';

interface ModalAñadirObligacionProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    clienteId?: number;
    gestoresCliente?: Array<{id: number, nombre: string, apellido: string}>; 
}

const ModalAñadirObligacion: React.FC<ModalAñadirObligacionProps> = ({ 
    isOpen, 
    onClose, 
    onSuccess, 
    clienteId,
    gestoresCliente = [] 
}) => {
    const [formData, setFormData] = useState({
        tipo_impuesto: 'DECLARACIÓN DEL IVA', 
        dia_vencimiento: '',
        usuario_id: '' ,
        es_historico: false,
        anio_historico: new Date().getFullYear(),
        mes_historico: 1,
    });
    
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            const defaultGestor = gestoresCliente.length > 0 ? gestoresCliente[0].id.toString() : '';
            
            setFormData({ 
                tipo_impuesto: 'DECLARACIÓN DEL IVA', 
                dia_vencimiento: '', 
                usuario_id: defaultGestor,
                es_historico: false,
                anio_historico: new Date().getFullYear(),
                mes_historico: 1,
            });
            setError(null);
        }
    }, [isOpen, gestoresCliente]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!clienteId) {
            setError('No se ha seleccionado un cliente.');
            return;
        }
        if (!formData.usuario_id) {
            setError('Elija quién se encarga de esta obligación.');
            return;
        }

        setIsSubmitting(true);
        try {
            await api.post('/obligacion', {
                tipo_impuesto: formData.tipo_impuesto,
                dia_vencimiento: Number(formData.dia_vencimiento),
                cliente_id: clienteId,
                usuario_id: Number(formData.usuario_id),
                es_historico: formData.es_historico,
                anio_historico: formData.es_historico ? formData.anio_historico : null,
                mes_historico: formData.es_historico ? formData.mes_historico : null
            });

            onSuccess();
            onClose();
        } catch (error: any) {
            console.error("Error al guardar la obligación:", error);
            setError(error.response?.data?.message || "No se pudo guardar la obligación.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const sinGestores = gestoresCliente.length === 0;

    return (
        <Dialogo
            id="modal-anadir-obligacion"
            etiqueta="Obligaciones tributarias"
            titulo="Añadir obligación"
            descripcion="Elija la obligación, su día límite y quién se encarga de presentarla."
            onClose={onClose}
            onSubmit={handleSubmit}
            ocupado={isSubmitting}
            pie={
                <>
                    <button type="button" onClick={onClose} disabled={isSubmitting} className={BOTON_SECUNDARIO}>Cancelar</button>
                    <button type="submit" disabled={isSubmitting || sinGestores} className={BOTON_PRIMARIO}>
                        {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                        {isSubmitting ? 'Guardando…' : 'Añadir obligación'}
                    </button>
                </>
            }
        >
            {error && <Aviso>{error}</Aviso>}
            {sinGestores && (
                <Aviso tono="info">Este cliente no tiene gestores. Asigne uno en su perfil antes de añadir obligaciones.</Aviso>
            )}

            <Campo etiqueta="Tipo de obligación" id="ob-tipo-etiqueta">
                <ListaDesplegable
                    labelledBy="ob-tipo-etiqueta"
                    opciones={TIPOS_OBLIGACION}
                    value={formData.tipo_impuesto}
                    onChange={(v) => setFormData({ ...formData, tipo_impuesto: v })}
                    className={CAMPO}
                />
            </Campo>

            <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Día límite" htmlFor="ob-dia" ayuda="Del 1 al 31 de cada período">
                    <input
                        id="ob-dia"
                        type="number"
                        inputMode="numeric"
                        min="1" max="31"
                        value={formData.dia_vencimiento}
                        onChange={(e) => setFormData({ ...formData, dia_vencimiento: e.target.value })}
                        className={`${CAMPO} tabular-nums`}
                        required
                    />
                </Campo>
                <Campo etiqueta="Encargado (recibe los avisos)" id="ob-encargado-etiqueta">
                    <ListaDesplegable
                        labelledBy="ob-encargado-etiqueta"
                        opciones={gestoresCliente.map((u) => ({ valor: String(u.id), texto: `${u.nombre} ${u.apellido}` }))}
                        value={formData.usuario_id}
                        onChange={(v) => setFormData({ ...formData, usuario_id: v })}
                        disabled={sinGestores}
                        className={CAMPO}
                    />
                </Campo>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
                <label className="flex cursor-pointer items-center justify-between gap-4">
                    <span>
                        <span className="block text-sm font-medium text-slate-900">Es un registro anterior</span>
                        <span className="block text-xs text-slate-500">Para cargar una obligación de un mes que ya pasó.</span>
                    </span>
                    <Interruptor checked={formData.es_historico} onChange={(e) => setFormData({ ...formData, es_historico: e.target.checked })} />
                </label>

                {formData.es_historico && (
                    <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                        <Campo etiqueta="Mes" id="ob-mes-etiqueta">
                            <ListaDesplegable
                                labelledBy="ob-mes-etiqueta"
                                opciones={MESES.map((m, i) => ({ valor: String(i + 1), texto: m }))}
                                value={String(formData.mes_historico)}
                                onChange={(v) => setFormData({ ...formData, mes_historico: Number(v) })}
                                className={CAMPO}
                            />
                        </Campo>
                        <Campo etiqueta="Año" htmlFor="ob-anio">
                            <input
                                id="ob-anio"
                                type="number"
                                min="2010" max={new Date().getFullYear()}
                                value={formData.anio_historico}
                                onChange={(e) => setFormData({ ...formData, anio_historico: Number(e.target.value) })}
                                className={`${CAMPO} tabular-nums`}
                            />
                        </Campo>
                    </div>
                )}
            </div>
        </Dialogo>
    );
};

export default ModalAñadirObligacion;
