<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consultante;
use App\Models\ConsultaTributaria;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

// "Mis Consultorías" de la intranet de MHORIZON (roles 1 y 3): consultas propias y sin límite.
// Siguen el mismo camino que las de los clientes: IA, revisión en Consultorías y respuesta por correo.
class MisConsultoriasController extends Controller
{
    public function index(Request $request)
    {
        $usuario = $request->user();
        $perfil = Consultante::where('correo', $this->correo($usuario))->first();

        $consultas = ConsultaTributaria::with('enviadaPor:id,nombre,apellido')
            ->where('usuario_id', $usuario->id)
            ->latest('id')
            ->get();

        return response()->json([
            // Lo que escribió la última vez, para no pedirlo de nuevo
            'perfil'    => ['titulo' => $perfil?->titulo ?? '', 'ciudad' => $perfil?->ciudad ?? ''],
            'consultas' => $consultas->map(fn ($c) => $this->formato($c))->values(),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'titulo'     => 'required|string|max:30',
            'ciudad'     => 'required|string|max:100',
            // El equipo no clasifica su consulta al enviarla: el tipo queda vacío y se puede definir al revisarla
            'tipo'       => ['nullable', 'string', Rule::in(ConsultaTributariaController::TIPOS)],
            'consulta'   => 'required|string|min:30|max:5000',
            'archivos'   => 'nullable|array|max:5',
            'archivos.*' => 'file|mimes:pdf|max:10240', // 10 MB por archivo
        ], [
            'required'         => 'Falta el campo :attribute.',
            'tipo.in'          => 'Elija el tema de su consulta: tributaria, contable o tributaria y contable.',
            'consulta.min'     => 'Describa la consulta con un poco más de detalle (mínimo 30 caracteres).',
            'consulta.max'     => 'La consulta puede tener máximo 5000 caracteres.',
            'archivos.max'     => 'Puede adjuntar máximo 5 archivos.',
            'archivos.*.mimes' => 'Solo se aceptan archivos PDF.',
            'archivos.*.max'   => 'Cada PDF puede pesar máximo 10 MB.',
        ], ['titulo' => 'título']);

        $usuario = $request->user();

        $consulta = DB::transaction(function () use ($request, $usuario, $data) {
            // El nombre, el correo y el cargo salen de la sesión, no del formulario
            $consultante = Consultante::firstOrNew(['correo' => $this->correo($usuario)]);
            $consultante->fill([
                'nombres'             => trim($usuario->nombre . ' ' . $usuario->apellido),
                'titulo'              => $data['titulo'],
                'ciudad'              => $data['ciudad'],
                'telefono'            => $consultante->telefono ?? '',
                'cargo'               => $usuario->cargo ?: 'Colaborador',
                'empresa'             => 'MHORIZON ECUADOR S.A.',
                'actividad_economica' => 'Consultoría tributaria y contable',
            ])->save();

            // usuario_id la marca como interna: aquí no se revisa el límite de consultas
            $consulta = $consultante->consultas()->create([
                'usuario_id' => $usuario->id,
                'consulta'   => trim($data['consulta']),
                'tipo'       => $data['tipo'] ?? null,
                'estado'     => 'pendiente',
            ]);

            $archivos = [];
            foreach ($request->file('archivos', []) as $archivo) {
                $archivos[] = [
                    'nombre' => $archivo->getClientOriginalName(),
                    'ruta'   => $archivo->store("consultas-tributarias/{$consulta->id}", 'local'),
                    'tamano' => $archivo->getSize(),
                ];
            }
            if ($archivos) {
                $consulta->update(['archivos' => $archivos]);
            }

            return $consulta;
        });

        return response()->json(['success' => true, 'consulta' => $this->formato($consulta)], 201);
    }

    // Informe en PDF: solo de sus propias consultas y cuando ya se envió
    public function documento(Request $request, int $id)
    {
        $consulta = ConsultaTributaria::where('usuario_id', $request->user()->id)->findOrFail($id);

        if ($consulta->estado !== 'enviada' || !$consulta->documento || !Storage::disk('local')->exists($consulta->documento)) {
            return response()->json(['message' => 'El informe de esta consulta todavía no está disponible.'], 404);
        }

        return Storage::disk('local')->download($consulta->documento, basename($consulta->documento));
    }

    private function correo($usuario): string
    {
        return mb_strtolower(trim($usuario->correo));
    }

    private function formato(ConsultaTributaria $c): array
    {
        $enviada = $c->estado === 'enviada';

        return [
            'id'            => $c->id,
            'numero'        => 'CT-' . $c->id,
            'tipo'          => $c->tipo,
            'asunto'        => $c->asunto,
            'consulta'      => $c->consulta,
            'estado'        => $enviada ? 'respondida' : 'en_revision',
            'creada'        => $c->created_at?->toIso8601String(),
            'respondida'    => $enviada ? $c->respondida_at?->toIso8601String() : null,
            'resuelta_por'  => $enviada && $c->enviadaPor ? trim($c->enviadaPor->nombre . ' ' . $c->enviadaPor->apellido) : null,
            'tiene_informe' => $enviada && (bool) $c->documento,
            'archivos'      => collect($c->archivos ?? [])->pluck('nombre')->values(),
            // Página de seguimiento, para pedir aclaraciones
            'seguimiento'   => $enviada && $c->token ? '/consulta-tributaria/seguimiento/' . $c->token : null,
        ];
    }
}