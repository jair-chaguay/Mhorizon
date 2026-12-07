<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\RespuestaConsultaMail;
use App\Models\ConsultaTributaria;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class ConsultaTributariaAdminController extends Controller
{
    private const ETIQUETAS ='<p><br><strong><b><em><i><u><s><h2><h3><h4><ul><ol><li><blockquote><table><thead><tbody><tr><th><td><hr>';

    public function index()
    {
        return response()->json(
            ConsultaTributaria::with('consultante:id,nombres,correo,empresa')
                ->latest()
                ->get(['id', 'consultante_id', 'tipo', 'asunto', 'consulta', 'estado', 'requiere_especialista', 'created_at', 'respondida_at'])
                // En la lista basta un extracto de la consulta
                ->each(fn ($c) => $c->consulta = \Illuminate\Support\Str::limit($c->consulta, 160))
        );
    }

    public function show(int $id)
    {
        $consulta = ConsultaTributaria::with(['consultante', 'enviadaPor:id,nombre,apellido'])->findOrFail($id);

        $data = $consulta->toArray();
        // Al navegador solo van los nombres de los archivos, no sus rutas en el servidor
        $data['archivos'] = collect($consulta->archivos ?? [])
            ->map(fn ($a, $i) => ['indice' => $i, 'nombre' => $a['nombre'] ?? "Archivo {$i}", 'tamano' => $a['tamano'] ?? null])
            ->values();

        return response()->json($data);
    }

    public function guardar(Request $request, int $id)
    {
        $data = $request->validate(['respuesta' => 'required|string|max:300000']);
        $consulta = ConsultaTributaria::findOrFail($id);

        if ($consulta->estado === 'enviada') {
            return response()->json(['message' => 'Esta consulta ya fue enviada al cliente.'], 409);
        }

        $consulta->update(['respuesta' => $this->limpiar($data['respuesta'])]);

        return response()->json(['success' => true]);
    }

    public function archivo(int $id, int $indice)
    {
        $consulta = ConsultaTributaria::findOrFail($id);
        $archivo = ($consulta->archivos ?? [])[$indice] ?? null;

        if (!$archivo || !Storage::disk('local')->exists($archivo['ruta'])) {
            return response()->json(['message' => 'Archivo no encontrado.'], 404);
        }

        return Storage::disk('local')->download($archivo['ruta'], $archivo['nombre'] ?? null);
    }

    public function documento(int $id)
    {
        $consulta = ConsultaTributaria::findOrFail($id);

        if (!$consulta->documento || !Storage::disk('local')->exists($consulta->documento)) {
            return response()->json(['message' => 'Documento no encontrado.'], 404);
        }

        return Storage::disk('local')->download($consulta->documento, basename($consulta->documento));
    }

    public function vistaPrevia(Request $request, int $id)
    {
        $data = $request->validate(['respuesta' => 'required|string|max:300000']);
        $consulta = ConsultaTributaria::with('consultante')->findOrFail($id);

        return response($this->generarPdf($consulta, $this->limpiar($data['respuesta'])), 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'inline; filename="vista-previa-CT-' . $id . '.pdf"',
        ]);
    }

    public function enviar(Request $request, int $id)
    {
        $data = $request->validate(['respuesta' => 'required|string|max:300000']);
        $consulta = ConsultaTributaria::with('consultante')->findOrFail($id);

        if ($consulta->estado === 'enviada') {
            return response()->json(['message' => 'Esta consulta ya fue enviada al cliente.'], 409);
        }
        if ($consulta->estado === 'procesando') {
            return response()->json(['message' => 'La IA todavía está trabajando en esta consulta. Espere un momento.'], 409);
        }

        $html = $this->limpiar($data['respuesta']);
        if (mb_strlen(trim(strip_tags($html))) < 20) {
            return response()->json(['message' => 'La respuesta está vacía o es demasiado corta.'], 422);
        }

        $pdf  = $this->generarPdf($consulta, $html);
        $ruta = "consultas-tributarias/{$consulta->id}/Informe_Consulta_CT-{$consulta->id}.pdf";
        Storage::disk('local')->put($ruta, $pdf);

        Mail::to($consulta->consultante->correo)->send(new RespuestaConsultaMail($consulta, $pdf));

        $consulta->update([
            'respuesta'     => $html,
            'documento'     => $ruta,
            'estado'        => 'enviada',
            'respondida_at' => now(),
            'enviada_por'   => $request->user()->id,
        ]);

        return response()->json(['success' => true, 'message' => 'Respuesta enviada a ' . $consulta->consultante->correo]);
    }

    private function limpiar(string $html): string
    {
        $html = strip_tags($html, self::ETIQUETAS);
        // Quita atributos (style, class, on...) para que nadie rompa el formato de la plantilla
        return preg_replace('/<([a-z0-9]+)\b[^>]*>/i', '<$1>', $html);
    }

    private function generarPdf(ConsultaTributaria $consulta, string $cuerpo): string
    {
        $opciones = new Options();
        $opciones->set('isRemoteEnabled', false);
        $opciones->set('defaultFont', 'DejaVu Sans');

        $dompdf = new Dompdf($opciones);
        $dompdf->loadHtml(view('pdf.consulta_tributaria', [
            'consulta'    => $consulta,
            'consultante' => $consulta->consultante,
            'cuerpo'      => $cuerpo,
        ])->render(), 'UTF-8');
        $dompdf->setPaper('A4');
        $dompdf->render();

        $dompdf->getCanvas()->page_text(
            480, 815, 'Página {PAGE_NUM} de {PAGE_COUNT}',
            $dompdf->getFontMetrics()->getFont('DejaVu Sans'), 8, [0.42, 0.45, 0.5]
        );

        return $dompdf->output();
    }
}