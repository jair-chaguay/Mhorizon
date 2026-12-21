<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ConsultaTributaria;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ConsultaSeguimientoController extends Controller
{
    private function buscar(string $token): ConsultaTributaria
    {
        abort_unless(strlen($token) >= 32, 404);
        return ConsultaTributaria::with(['consultante', 'membresia', 'aclaraciones', 'reestructuracion:id,consulta_origen_id,token'])
            ->where('token', $token)
            ->firstOrFail();
    }

    // Lo que ve el cliente. Nada de datos internos (notas de la IA, revisor, borradores).
    private function formato(ConsultaTributaria $c): array
    {
        $estado = match ($c->estado) {
            'enviada'        => 'respondida',
            'esperando_info' => 'esperando_info',
            'reestructurada' => 'reestructurada',
            default          => 'en_revision',
        };
        $p = $c->consultante;
        // Con membresía, las consultas disponibles son las de su período (no se acumulan)
        $m = $c->membresia;

        return [
            'numero'                 => 'CTC-' . $c->id,
            'asunto'                 => $c->asunto,
            'tipo'                   => $c->tipo,
            'nombre'                 => $p ? explode(' ', trim($p->nombres))[0] : '',
            'estado'                 => $estado,
            'creada'                 => $c->created_at?->toIso8601String(),
            'respondida'             => $estado === 'respondida' ? $c->respondida_at?->toIso8601String() : null,
            'consulta'               => $c->consulta,
            // Aclaraciones
            'aclaraciones'           => $c->aclaraciones->map(fn ($a) => [
                'pregunta'   => $a->pregunta,
                'estado'     => $a->estado === 'enviada' ? 'respondida' : 'en_revision',
                'respuesta'  => $a->estado === 'enviada' ? $a->respuesta : null,
                'creada'     => $a->created_at?->toIso8601String(),
                'respondida' => $a->estado === 'enviada' ? $a->respondida_at?->toIso8601String() : null,
            ])->values(),
            'aclaraciones_restantes' => $c->aclaracionesRestantes(),
            'aclaraciones_max'       => ConsultaTributaria::MAX_ACLARACIONES,
            'aclaracion_hasta'       => $c->aclaracionHasta()?->toIso8601String(),
            // Información pedida por el revisor
            'solicitud'              => $estado === 'esperando_info' ? $c->solicitud_informacion : null,
            'cupos'                  => $m ? ($m->activa ? $m->restantes() : 0) : ($p ? $p->cuposSinVencimiento() : 0),
            'limite'                 => $m ? $m->limite() : ($p ? (int) $p->limite_consultas : 0),
            // Cuando ya completó la información: el número de la consulta nueva
            'nueva'                  => $c->reestructuracion ? [
                'numero' => 'CTC-' . $c->reestructuracion->id,
                'token'  => $c->reestructuracion->token,
            ] : null,
        ];
    }

    public function show(string $token)
    {
        return response()->json($this->formato($this->buscar($token)));
    }

    public function aclarar(Request $request, string $token)
    {
        $data = $request->validate([
            'pregunta' => 'required|string|min:10|max:800',
        ], [
            'pregunta.required' => 'Escriba su pregunta.',
            'pregunta.min'      => 'Escriba su pregunta con un poco más de detalle.',
            'pregunta.max'      => 'La pregunta debe ser breve (máximo 800 caracteres). Si es un tema nuevo, envíe una consulta nueva.',
        ]);

        return DB::transaction(function () use ($token, $data) {
            $consulta = ConsultaTributaria::where('token', $token)->lockForUpdate()->firstOrFail();

            if ($consulta->aclaracionesRestantes() <= 0) {
                $mensaje = $consulta->estado !== 'enviada'
                    ? 'Podrá hacer preguntas de aclaración cuando reciba la respuesta de su consulta.'
                    : 'Ya no puede hacer más aclaraciones sobre esta consulta. Para un tema nuevo, envíe una consulta nueva.';
                return response()->json(['message' => $mensaje], 409);
            }

            $consulta->aclaraciones()->create(['pregunta' => trim($data['pregunta']), 'estado' => 'pendiente']);

            return response()->json(['success' => true] + $this->formato($this->buscar($token)), 201);
        });
    }

    public function completar(Request $request, string $token)
    {
        $data = $request->validate([
            'informacion' => 'required|string|min:10|max:5000',
            'archivos'    => 'nullable|array|max:5',
            'archivos.*'  => 'file|mimes:pdf|max:10240',
        ], [
            'informacion.required' => 'Escriba la información que le pedimos.',
            'informacion.min'      => 'Escriba la información con un poco más de detalle.',
            'archivos.max'         => 'Puede adjuntar máximo 5 archivos.',
            'archivos.*.mimes'     => 'Solo se aceptan archivos PDF.',
            'archivos.*.max'       => 'Cada PDF puede pesar máximo 10 MB.',
        ]);

        return DB::transaction(function () use ($request, $token, $data) {
            $original = ConsultaTributaria::with(['consultante', 'membresia'])->where('token', $token)->lockForUpdate()->firstOrFail();

            if ($original->estado !== 'esperando_info') {
                return response()->json(['message' => 'Esta consulta no está esperando información.'], 409);
            }

            // Como la información la pidió MHORIZON, se permite aunque la prueba haya vencido,
            // pero solo si le queda al menos una consulta
            // Si es de una membresía, cuenta su período; mientras la membresía no esté desactivada a mano.
            $membresia = $original->membresia;
            $sinCupo = $membresia
                ? (!$membresia->activa || $membresia->restantes() <= 0)
                : $original->consultante->cuposSinVencimiento() <= 0;
            if ($sinCupo) {
                return response()->json([
                    'codigo'  => 'SIN_CONSULTAS',
                    'message' => 'Ya no le quedan consultas disponibles para reestructurar esta consultoría.',
                ], 403);
            }

            $nueva = $original->consultante->consultas()->create([
                'membresia_id'       => $original->membresia_id,
                'consulta_origen_id' => $original->id,
                'consulta'           => $original->consulta . "\n\nInformación adicional:\n" . trim($data['informacion']),
                'tipo'               => $original->tipo,
                'estado'             => 'pendiente',
            ]);

            // Se conservan los documentos de la consulta original y se suman los nuevos
            $archivos = $original->archivos ?? [];
            foreach ($request->file('archivos', []) as $archivo) {
                $archivos[] = [
                    'nombre' => $archivo->getClientOriginalName(),
                    'ruta'   => $archivo->store("consultas-tributarias/{$nueva->id}", 'local'),
                    'tamano' => $archivo->getSize(),
                ];
            }
            if ($archivos) {
                $nueva->update(['archivos' => array_values($archivos)]);
            }

            $original->update(['estado' => 'reestructurada']);

            return response()->json([
                'success' => true,
                'numero'  => 'CTC-' . $nueva->id,
                'token'   => $nueva->token,
                'cupos'   => $membresia ? $membresia->fresh()->restantes() : $original->consultante->cuposSinVencimiento(),
            ], 201);
        });
    }
}
