/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { Check, Loader2 } from 'lucide-react';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { Campo } from '../PiezasFormulario';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';
import { TIPOS_OBLIGACION } from '../obligaciones';

interface ModalEditarObligacionProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    obligacionId: number | null;
    currentUserId?: number | string;
    tipoImpuesto?: string;
    gestoresCliente?: Array<{id: number, nombre: string, apellido: string}>;
}



const ModalEditarObligacion: React.FC<ModalEditarObligacionProps> = ({ 
    isOpen, 
    onClose, 
    onSuccess, 
    obligacionId, 
    currentUserId, 
    tipoImpuesto,
    gestoresCliente = [] // Inicializamos por seguridad
}) => {
    const [usuarioId, setUsuarioId] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setUsuarioId(currentUserId ? currentUserId.toString() : '');
            setError(null);
        }
    }, [isOpen, currentUserId]);

    if (!isOpen || !obligacionId) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!usuarioId) {
            setError('Elija quién se encarga de esta obligación.');
            return;
        }

        setIsSubmitting(true);
        try {
            await api.put(`/obligacion/${obligacionId}`, {
                usuario_id: Number(usuarioId)
            });

            onSuccess();
            onClose();
        } catch (error: any) {
            console.error("Error al actualizar la obligación:", error);
            setError(error.response?.data?.message || "No se pudo actualizar la obligación.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const sinGestores = gestoresCliente.length === 0;
    const nombre = TIPOS_OBLIGACION.find((o) => o.valor === tipoImpuesto)?.texto ?? tipoImpuesto ?? 'Obligación';

    return (
        <Dialogo
            id="modal-editar-obligacion"
            etiqueta="Cambiar encargado"
            titulo={nombre}
            onClose={onClose}
            onSubmit={handleSubmit}
            ocupado={isSubmitting}
            ancho="md"
            pie={
                <>
                    <button type="button" onClick={onClose} disabled={isSubmitting} className={BOTON_SECUNDARIO}>Cancelar</button>
                    <button type="submit" disabled={isSubmitting || sinGestores} className={BOTON_PRIMARIO}>
                        {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                        {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
                    </button>
                </>
            }
        >
            {error && <Aviso>{error}</Aviso>}
            {sinGestores && <Aviso tono="info">Este cliente no tiene gestores. Asigne uno en su perfil antes de cambiar el encargado.</Aviso>}
            <Campo etiqueta="Encargado (recibe los avisos)" id="ob-editar-etiqueta">
                <ListaDesplegable
                    labelledBy="ob-editar-etiqueta"
                    opciones={gestoresCliente.map((u) => ({ valor: String(u.id), texto: `${u.nombre} ${u.apellido}` }))}
                    value={usuarioId}
                    onChange={setUsuarioId}
                    disabled={sinGestores}
                    className={CAMPO}
                />
            </Campo>
        </Dialogo>
    );
};

export default ModalEditarObligacion;
