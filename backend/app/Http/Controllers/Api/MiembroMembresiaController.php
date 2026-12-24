<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\MembresiaSolicitudMail;
use App\Models\ConsultaTributaria;
use App\Models\Membresia;
use App\Services\CorreoMilton;
use App\Services\PrecioMembresia;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

// Portal Cliente (roles 2 y 4): el estado de la membresía del usuario, si tiene, y sus consultas
class MiembroMembresiaController extends Controller
{
    private function membresia(Request $request): ?Membresia
    {
        return Membresia::where('usuario_id', $request->user()->id)->first();
    }

    public function index(Request $request)
    {
        $m = $this->membresia($request);
        if (!$m) {
            return response()->json(['membresia' => null, 'consultas' => []]);
        }

        $consultas = $m->consultas()->with('enviadaPor:id,nombre,apellido')->latest('id')->get();

        return response()->json([
            'membresia' => [
                'ruc'            => $m->ruc,
                'empresa'        => $m->empresa,
                'estado'         => $m->estado(),
                'es_prueba'      => $m->origen === 'prueba',
                'limite'         => $m->limite(),
                'usadas'         => $m->usadas(),
                'restantes'      => $m->puedeConsultar() ? $m->restantes() : 0,
                'periodo_inicia' => $m->periodo_inicia_at?->toIso8601String(),
                'periodo_vence'  => $m->periodo_vence_at?->toIso8601String(),
                'se_renuevan'    => $m->consultasSeRenuevanAt()?->toIso8601String(),
                'acceso_hasta'   => $m->accesoHasta()->toIso8601String(),
                'puede_consultar' => $m->puedeConsultar(),
                // Lo que ya pidió (activar, renovar o más consultas) y todavía no se atiende
                'solicitud'      => $m->solicitudPendiente(),
                // Para renovar desde el portal sin volver a escribir sus datos
                'contacto'       => [
                    'nombre'   => $m->nombre,
                    'correo'   => $m->correo,
                    'telefono' => $m->telefono,
                    'ciudad'   => $m->ciudad,
                    'perfil'   => $m->perfil,
                ],
            ],
            'consultas' => $consultas->map(fn ($c) => $this->formato($c))->values(),
        ]);
    }

    // Activar, renovar o pedir más consultas. Por ahora el pago es manual: el equipo recibe el aviso, le envía
    // la factura al cliente y, con el pago confirmado, activa el período desde la intranet.
    public function solicitar(Request $request)
    {
        $m = $this->membresia($request);
        if (!$m) {
            return response()->json(['message' => 'Su usuario no tiene una membresía registrada.'], 404);
        }
        $data = $request->validate([
            'tipo'  => ['required', Rule::in(Membresia::SOLICITUDES)],
            'meses' => 'nullable|integer|min:1|max:' . PrecioMembresia::MESES_MAXIMO,
        ]);

        return self::registrarSolicitud($m, $data['tipo'], 'el Portal Cliente', isset($data['meses']) ? (int) $data['meses'] : null);
    }

    // También la usa el chat de consultoría (con el RUC) cuando la prueba o el período terminaron
    public static function registrarSolicitud(Membresia $m, string $tipo, string $desde, ?int $meses = null)
    {
        if ($m->estado() === 'desactivada') {
            return response()->json(['message' => 'Esta membresía está desactivada. Escríbanos y la revisamos con usted.', 'codigo' => 'SUSCRIPCION_DESACTIVADA'], 409);
        }

        if ($m->solicitar($tipo, $meses)) {
            try {
                CorreoMilton::avisarMembresia(new MembresiaSolicitudMail($m, $tipo, $desde));
            } catch (\Throwable $e) {
                Log::error('No se pudo avisar al equipo de la solicitud de membresía', ['membresia' => $m->id, 'error' => $e->getMessage()]);
            }
        }

        return response()->json(['success' => true, 'solicitud' => $m->solicitudPendiente(), 'correo' => \App\Models\Consultante::ocultarCorreo($m->correo)]);
    }

    // Informe en PDF: solo de sus consultas y cuando ya se envió
    public function documento(Request $request, int $id)
    {
        $m = $this->membresia($request);
        abort_unless($m, 404);

        $consulta = ConsultaTributaria::where('membresia_id', $m->id)->findOrFail($id);

        if ($consulta->estado !== 'enviada' || !$consulta->documento || !Storage::disk('local')->exists($consulta->documento)) {
            return response()->json(['message' => 'El informe de esta consulta todavía no está disponible.'], 404);
        }

        return Storage::disk('local')->download($consulta->documento, basename($consulta->documento));
    }

    private function formato(ConsultaTributaria $c): array
    {
        $enviada = $c->estado === 'enviada';

        return [
            'id'            => $c->id,
            'numero'        => 'CTC-' . $c->id,
            'tipo'          => $c->tipo,
            'asunto'        => $c->asunto,
            'consulta'      => $c->consulta,
            'estado'        => $enviada ? 'respondida' : ($c->estado === 'esperando_info' ? 'esperando_info' : 'en_revision'),
            'creada'        => $c->created_at?->toIso8601String(),
            'respondida'    => $enviada ? $c->respondida_at?->toIso8601String() : null,
            'resuelta_por'  => $enviada && $c->enviadaPor ? trim($c->enviadaPor->nombre . ' ' . $c->enviadaPor->apellido) : null,
            'tiene_informe' => $enviada && (bool) $c->documento,
            'archivos'      => collect($c->archivos ?? [])->pluck('nombre')->values(),
            // Página de seguimiento: aclaraciones, o completar la información que se le pidió
            'seguimiento'   => in_array($c->estado, ['enviada', 'esperando_info'], true) && $c->token
                ? '/consulta-tributaria/seguimiento/' . $c->token : null,
        ];
    }
}
