<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\RespuestaAclaracionMail;
use App\Mail\RespuestaConsultaMail;
use App\Mail\SolicitudInformacionMail;
use App\Models\ConsultaAclaracion;
use App\Models\ConsultaTributaria;
use App\Services\CorreoMilton;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ConsultaTributariaAdminController extends Controller
{
    private const ETIQUETAS ='<p><br><strong><b><em><i><u><s><h2><h3><h4><ul><ol><li><blockquote><table><thead><tbody><tr><th><td><hr><a><mark><span><colgroup><col>';

    private const CERRADAS = ['enviada', 'esperando_info', 'reestructurada'];

    public function index()
    {
        return response()->json(
            ConsultaTributaria::query()
                ->select(['id', 'consultante_id', 'consulta_origen_id', 'tipo', 'asunto', 'consulta', 'estado', 'requiere_especialista', 'created_at', 'respondida_at'])
                ->with('consultante:id,nombres,correo,empresa')
                ->withCount(['aclaraciones as aclaraciones_por_revisar' => fn ($q) => $q->whereIn('estado', ['por_revisar', 'error', 'pendiente', 'procesando'])])
                ->latest()
                ->get()
                ->each(fn ($c) => $c->consulta = \Illuminate\Support\Str::limit($c->consulta, 160))
        );
    }

    public function show(int $id)
    {
        $consulta = ConsultaTributaria::with([
            'consultante', 'membresia', 'enviadaPor:id,nombre,apellido', 'solicitadaPor:id,nombre,apellido',
            'aclaraciones.enviadaPor:id,nombre,apellido', 'reestructuracion:id,consulta_origen_id',
        ])->findOrFail($id);

        $data = $consulta->toArray();
        $data['archivos'] = collect($consulta->archivos ?? [])
            ->map(fn ($a, $i) => ['indice' => $i, 'nombre' => $a['nombre'] ?? "Archivo {$i}", 'tamano' => $a['tamano'] ?? null])
            ->values();
        $data['reestructurada_en'] = $consulta->reestructuracion?->id;
        $data['cupos_cliente'] = $consulta->consultante?->cuposSinVencimiento() ?? 0;
        $data['limite_cliente'] = (int) ($consulta->consultante?->limite_consultas ?? 0);
        // Consulta de un miembro: las consultas disponibles son las de su período de membresía
        if ($m = $consulta->membresia) {
            $data['cupos_cliente'] = $m->activa ? $m->restantes() : 0;
            $data['limite_cliente'] = $m->limite();
            $data['membresia'] = [
                'id' => $m->id, 'ruc' => $m->ruc, 'estado' => $m->estado(), 'es_prueba' => $m->origen === 'prueba',
                'vence' => $m->periodo_vence_at?->toIso8601String(),
            ];
        }
        unset($data['reestructuracion']);

        return response()->json($data);
    }

    // Solo administradores (rol 3): borra la consulta, sus aclaraciones y sus archivos.
    // Si era de una membresía y del período en curso, deja de contar en el saldo del cliente.
    public function destroy(int $id)
    {
        $consulta = ConsultaTributaria::findOrFail($id);

        \Illuminate\Support\Facades\DB::transaction(function () use ($consulta) {
            // La consulta que la reestructuró (si existe) queda sin origen en lugar de apuntar a una que ya no está
            ConsultaTributaria::where('consulta_origen_id', $consulta->id)->update(['consulta_origen_id' => null]);
            $consulta->delete(); // las aclaraciones se borran en cascada
        });
        Storage::disk('local')->deleteDirectory("consultas-tributarias/{$consulta->id}");

        return response()->json(['success' => true]);
    }

    public function guardar(Request $request, int $id)
    {
        $data = $request->validate(['respuesta' => 'required|string|max:300000']);
        $consulta = ConsultaTributaria::findOrFail($id);

        if (in_array($consulta->estado, self::CERRADAS, true)) {
            return response()->json(['message' => $this->motivoCerrada($consulta)], 409);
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
            'Content-Disposition' => 'inline; filename="vista-previa-CTC-' . $id . '.pdf"',
        ]);
    }

    public function enviar(Request $request, int $id)
    {
        $data = $request->validate(['respuesta' => 'required|string|max:300000']);
        $consulta = ConsultaTributaria::with('consultante')->findOrFail($id);

        if (in_array($consulta->estado, self::CERRADAS, true)) {
            return response()->json(['message' => $this->motivoCerrada($consulta)], 409);
        }
        if ($consulta->estado === 'procesando') {
            return response()->json(['message' => 'La IA todavía está trabajando en esta consulta. Espere un momento.'], 409);
        }

        $html = $this->limpiar($data['respuesta']);
        if (mb_strlen(trim(strip_tags($html))) < 20) {
            return response()->json(['message' => 'La respuesta está vacía o es demasiado corta.'], 422);
        }

        $pdf  = $this->generarPdf($consulta, $html);
        $ruta = "consultas-tributarias/{$consulta->id}/Informe_Consulta_CTC-{$consulta->id}.pdf";
        Storage::disk('local')->put($ruta, $pdf);

        CorreoMilton::enviar($consulta->consultante->correo, new RespuestaConsultaMail($consulta, $pdf));

        $consulta->update([
            'respuesta'     => $html,
            'documento'     => $ruta,
            'estado'        => 'enviada',
            'respondida_at' => now(),
            'enviada_por'   => $request->user()->id,
        ]);

        return response()->json(['success' => true, 'message' => 'Respuesta enviada a ' . $consulta->consultante->correo]);
    }

    // El revisor pide al cliente la información que falta. Con ella, la consulta se rehace como una nueva.
    public function solicitarInformacion(Request $request, int $id)
    {
        $data = $request->validate(['mensaje' => 'required|string|min:20|max:5000'], [
            'mensaje.required' => 'Escriba qué información necesita.',
            'mensaje.min'      => 'Escriba con un poco más de detalle qué información necesita.',
        ]);
        $consulta = ConsultaTributaria::with('consultante')->findOrFail($id);

        if (!in_array($consulta->estado, ['por_revisar', 'error'], true)) {
            return response()->json(['message' => 'Solo se puede pedir información de una consulta por revisar.'], 409);
        }

        if($consulta->usuario_id){
            return response()->json([
                'message'=> 'Es una consulta interna. Pídale el dato directamente a ' . $consulta->consultante->nombres . ' y que la envíe de nuevo: no tiene límite de consultas.',
            ], 409);
        }

        $cupos = $consulta->consultante->cuposSinVencimiento();
        if ($cupos <= 0) {
            return response()->json([
                'message' => 'El cliente ya no tiene consultas disponibles: no podría enviar la información. Responda con lo que hay o súbale el límite.',
            ], 409);
        }

        $mensaje = trim($data['mensaje']);
        CorreoMilton::enviar(
            $consulta->consultante->correo,
            new SolicitudInformacionMail($consulta, $mensaje, $cupos - 1, (int) $consulta->consultante->limite_consultas)
        );

        $consulta->update([
            'estado'                => 'esperando_info',
            'solicitud_informacion' => $mensaje,
            'solicitud_enviada_at'  => now(),
            'solicitada_por'        => $request->user()->id,
        ]);

        return response()->json(['success' => true, 'message' => 'Se pidió la información a ' . $consulta->consultante->correo]);
    }

    public function guardarAclaracion(Request $request, int $id, int $aclaracion)
    {
        $data = $request->validate(['respuesta' => 'required|string|max:20000']);
        $a = ConsultaAclaracion::where('consulta_id', $id)->findOrFail($aclaracion);

        if ($a->estado === 'enviada') {
            return response()->json(['message' => 'Esta aclaración ya fue enviada al cliente.'], 409);
        }

        $a->update(['respuesta' => trim($data['respuesta'])]);

        return response()->json(['success' => true]);
    }

    public function enviarAclaracion(Request $request, int $id, int $aclaracion)
    {
        $data = $request->validate(['respuesta' => 'required|string|min:20|max:20000'], [
            'respuesta.min' => 'La respuesta está vacía o es demasiado corta.',
        ]);
        $a = ConsultaAclaracion::with('consulta.consultante')->where('consulta_id', $id)->findOrFail($aclaracion);

        if ($a->estado === 'enviada') {
            return response()->json(['message' => 'Esta aclaración ya fue enviada al cliente.'], 409);
        }
        if ($a->estado === 'procesando') {
            return response()->json(['message' => 'La IA todavía está trabajando en esta aclaración. Espere un momento.'], 409);
        }

        $a->respuesta = trim($data['respuesta']);
        CorreoMilton::enviar($a->consulta->consultante->correo, new RespuestaAclaracionMail($a));

        $a->update([
            'respuesta'     => $a->respuesta,
            'estado'        => 'enviada',
            'respondida_at' => now(),
            'enviada_por'   => $request->user()->id,
        ]);

        return response()->json(['success' => true, 'message' => 'Aclaración enviada a ' . $a->consulta->consultante->correo]);
    }

    private function motivoCerrada(ConsultaTributaria $c): string
    {
        return match ($c->estado) {
            'esperando_info' => 'Esta consulta está esperando la información que se le pidió al cliente.',
            'reestructurada' => 'Esta consulta se reestructuró en una nueva con la información del cliente.',
            default          => 'Esta consulta ya fue enviada al cliente.',
        };
    }

    private function limpiar(string $html): string
    {
        $html = strip_tags($html, self::ETIQUETAS);
        // Solo se conservan los atributos seguros del editor: alineación, color, resaltado, enlaces y celdas unidas.
        // Todo lo demás (class, on..., otros estilos) se quita para que nadie rompa el formato de la plantilla.
        return preg_replace_callback('/<([a-z0-9]+)\b([^>]*)>/i', function ($m) {
            $tag = strtolower($m[1]);
            $attrs = [];
            preg_match_all('/([a-z-]+)\s*=\s*("([^"]*)"|\'([^\']*)\')/i', $m[2], $pares, PREG_SET_ORDER);
            foreach ($pares as $p) {
                $nombre = strtolower($p[1]);
                $valor = html_entity_decode($p[3] !== '' ? $p[3] : ($p[4] ?? ''), ENT_QUOTES);

                if ($nombre === 'style') {
                    $ok = [];
                    foreach (explode(';', $valor) as $regla) {
                        [$prop, $val] = array_map('trim', explode(':', $regla, 2) + [1 => '']);
                        $prop = strtolower($prop);
                        if ($prop === 'text-align' && in_array(strtolower($val), ['left', 'center', 'right', 'justify'], true)) {
                            $ok[] = "text-align: {$val}";
                        } elseif (in_array($prop, ['color', 'background-color'], true)
                            && preg_match('/^(#[0-9a-f]{3,8}|rgba?\([0-9.,\s%]+\))$/i', $val)) {
                            $ok[] = "{$prop}: {$val}";
                        }
                    }
                    if ($ok) $attrs[] = 'style="' . e(implode('; ', $ok)) . '"';
                } elseif ($nombre === 'href' && $tag === 'a' && preg_match('#^(https?://|mailto:|tel:)#i', $valor)) {
                    $attrs[] = 'href="' . e($valor) . '" target="_blank" rel="noopener noreferrer"';
                } elseif ($nombre === 'data-color' && $tag === 'mark' && preg_match('/^#[0-9a-f]{3,8}$/i', $valor)) {
                    $attrs[] = 'data-color="' . e($valor) . '"';
                } elseif (in_array($nombre, ['colspan', 'rowspan'], true) && in_array($tag, ['td', 'th'], true) && ctype_digit($valor)) {
                    $attrs[] = $nombre . '="' . (int) $valor . '"';
                }
            }
            return '<' . $tag . ($attrs ? ' ' . implode(' ', $attrs) : '') . '>';
        }, $html);
    }

    private function generarPdf(ConsultaTributaria $consulta, string $cuerpo): string
    {
        $opciones = new Options();
        $opciones->set('isRemoteEnabled', false);
        $opciones->set('defaultFont', 'Times-Roman');

        $dompdf = new Dompdf($opciones);
        $dompdf->loadHtml(view('pdf.consulta_tributaria', [
            'consulta'    => $consulta,
            'consultante' => $consulta->consultante,
            'cuerpo'      => $cuerpo,
        ])->render(), 'UTF-8');
        $dompdf->setPaper('A4');
        $dompdf->render();

        return $dompdf->output();
    }
}