import api from '../../../api/axios';

// Informe que recibió el cliente con la respuesta de su consulta
export const pdfEnviado = async (consultaId: number): Promise<Blob> => {
  const { data } = await api.get(`/consultas-tributarias/${consultaId}/documento`, { responseType: 'blob' });
  return new Blob([data as Blob], { type: 'application/pdf' });
};

// Abre un PDF en otra pestaña. La pestaña se abre antes de pedir el archivo para que el navegador no la bloquee
export const abrirEnPestana = async (obtener: () => Promise<Blob>, alFallar: () => void) => {
  const ventana = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await obtener());
    if (ventana) ventana.location.href = url;
    else window.location.href = url;
  } catch {
    ventana?.close();
    alFallar();
  }
};

// Los celulares no muestran un PDF dentro de la página: ahí se abre en otra pestaña
export const muestraPdfDentro = () => navigator.pdfViewerEnabled !== false && window.matchMedia('(min-width: 768px)').matches;
