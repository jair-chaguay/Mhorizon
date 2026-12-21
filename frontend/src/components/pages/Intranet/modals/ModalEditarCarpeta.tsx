import React, { useState, useEffect } from 'react';
import { Check, Loader2 } from 'lucide-react';
import api from '../../../../api/axios';
import { Campo } from '../PiezasFormulario';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';

interface ModalEditarCarpetaProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  config: { endpoint: string; currentName: string; title: string } | null;
}

const ModalEditarCarpeta: React.FC<ModalEditarCarpetaProps> = ({ isOpen, onClose, onSuccess, config }) => {
  const [nombre, setNombre] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && config) {
      setNombre(config.currentName);
      setError(null);
    }
  }, [isOpen, config]);

  if (!isOpen || !config) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await api.put(config.endpoint, { nombre });
      onSuccess();
      onClose();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      if (error.response?.status === 403) {
        setError('Solo los administradores pueden cambiar el nombre de las carpetas.');
      } else {
        console.error("Error al actualizar la carpeta:", error);
        setError('No se pudo cambiar el nombre. Intente de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialogo
      id="modal-editar-carpeta"
      etiqueta="Biblioteca operativa"
      titulo="Cambiar el nombre de la carpeta"
      onClose={onClose}
      onSubmit={handleSubmit}
      ocupado={loading}
      ancho="md"
      pie={
        <>
          <button type="button" onClick={onClose} disabled={loading} className={BOTON_SECUNDARIO}>Cancelar</button>
          <button type="submit" disabled={loading || nombre.trim() === '' || nombre === config.currentName} className={BOTON_PRIMARIO}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            {loading ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      {error && <Aviso>{error}</Aviso>}
      <Campo etiqueta="Nombre de la carpeta" htmlFor="editar-carpeta-nombre">
        <input id="editar-carpeta-nombre" type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} className={CAMPO} required autoFocus />
      </Campo>
    </Dialogo>
  );
};

export default ModalEditarCarpeta;
