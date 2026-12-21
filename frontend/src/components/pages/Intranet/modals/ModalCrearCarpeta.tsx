import React, { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import api from '../../../../api/axios';
import { Campo } from '../PiezasFormulario';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';


interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    config: {
        title: string;
        placeholder: string;
        type: 'ROOT' | 'PERIODOS' | 'SUBCARPETAS' | 'ARCHIVOS';
        parentId: number | null;
    };
}

const ModalCrearCarpeta: React.FC<Props> = ({ isOpen, onClose, onSuccess, config }) => {
    const [nombre, setNombre] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            if (config.type === 'PERIODOS') {
                await api.post('/biblioteca/periodo', {
                    cliente_id: config.parentId,
                    anio: nombre
                });
            } else if (config.type === 'SUBCARPETAS') {
                await api.post('/biblioteca/subcarpeta', {
                    periodo_id: config.parentId,
                    nombre: nombre
                });
            } else if (config.type === 'ROOT') {
                await api.post('/cliente', {
                    razon_social_nombres: nombre,
                    tipo_persona: 'Jurídica',
                    identificacion: 'TEMP-' + Date.now(), 
                });
            }

            setNombre("");
            onSuccess();
            onClose();
        } catch {
            setError('No se pudo crear. Revise que no exista otra con el mismo nombre.');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const etiqueta = config.type === 'ROOT' ? 'Razón social del cliente' : config.type === 'PERIODOS' ? 'Nombre de la carpeta principal' : 'Nombre de la carpeta';
    const cerrar = () => {
        setError(null);
        onClose();
    };

    return (
        <Dialogo
            id="modal-crear-carpeta"
            etiqueta="Biblioteca operativa"
            titulo={config.title}
            onClose={cerrar}
            onSubmit={handleSubmit}
            ocupado={loading}
            ancho="md"
            pie={
                <>
                    <button type="button" onClick={cerrar} disabled={loading} className={BOTON_SECUNDARIO}>Cancelar</button>
                    <button type="submit" disabled={loading || !nombre.trim()} className={BOTON_PRIMARIO}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                        {loading ? 'Creando…' : 'Crear'}
                    </button>
                </>
            }
        >
            {error && <Aviso>{error}</Aviso>}
            <Campo etiqueta={etiqueta} htmlFor="carpeta-nombre">
                <input
                    id="carpeta-nombre"
                    autoFocus
                    className={CAMPO}
                    placeholder={config.placeholder}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    required
                />
            </Campo>
        </Dialogo>
    );
};

export default ModalCrearCarpeta;
