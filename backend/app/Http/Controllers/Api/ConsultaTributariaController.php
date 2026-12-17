<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consultante;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ConsultaTributariaController extends Controller
{
    // 'otros' = otros temas relacionados; 'tributaria_contable' se conserva para las consultas anteriores
    public const TIPOS = ['tributaria', 'contable', 'otros', 'tributaria_contable'];

    public const INGRESOS = [
        'Hasta USD 20.000',
        'USD 20.001 a 300.000',
        'USD 300.001 a 1.000.000',
        'Más de USD 1.000.000',
    ];

    // Una persona se reconoce por su correo o por su celular. Si el celular ya está registrado con
    // otro correo, es la misma persona con otro correo: no se le abre una prueba nueva.
    private function identificar(string $correo, string $telefono, bool $bloquear = false): array
    {
        $consulta = fn () => $bloquear ? Consultante::query()->lockForUpdate() : Consultante::query();

        $porCorreo = $consulta()->where('correo', $correo)->first();
        $porTelefono = $telefono !== '' ? $consulta()->where('telefono_normalizado', $telefono)->first() : null;

        if ($porTelefono && (!$porCorreo || $porTelefono->id !== $porCorreo->id)) {
            return [null, $porTelefono];
        }
        return [$porCorreo, null];
    }

    private function estado(?Consultante $c, ?Consultante $conflicto): array
    {
        if ($conflicto) {
            return [
                'estado'            => 'conflicto',
                'restantes'         => 0,
                'limite'            => Consultante::LIMITE_PRUEBA,
                'vence'             => null,
                'correo_registrado' => Consultante::ocultarCorreo($conflicto->correo),
                'message'           => 'Este celular ya está registrado con el correo ' . Consultante::ocultarCorreo($conflicto->correo) . '. Use ese correo para continuar.',
            ];
        }
        if (!$c) {
            return ['estado' => 'nuevo', 'restantes' => Consultante::LIMITE_PRUEBA, 'limite' => Consultante::LIMITE_PRUEBA, 'vence' => null];
        }

        $restantes = $c->restantes();
        return [
            'estado'    => $c->pruebaVencida() ? 'vencida' : ($restantes <= 0 ? 'agotada' : 'activa'),
            'restantes' => $restantes,
            'limite'    => (int) $c->limite_consultas,
            'vence'     => $c->prueba_vence_at?->toIso8601String(),
        ];
    }

    // El chat la llama cuando la persona termina de llenar sus datos
    public function verificar(Request $request)
    {
        $data = $request->validate([
            'correo'   => 'required|email|max:255',
            'telefono' => 'nullable|string|max:20',
        ]);

        [$c, $conflicto] = $this->identificar(
            mb_strtolower(trim($data['correo'])),
            Consultante::normalizarTelefono($data['telefono'] ?? '')
        );

        return response()->json($this->estado($c, $conflicto));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'nombres'             => 'required|string|max:255',
            'titulo'              => 'required|string|max:30',
            'correo'              => 'required|email|max:255',
            'telefono'            => ['required', 'string', 'max:20', 'regex:/^[0-9+\s()\-]{7,20}$/'],
            'cargo'               => 'required|string|max:150',
            'empresa'             => 'required|string|max:255',
            'ciudad'              => 'required|string|max:100',
            'actividad_economica' => 'required|string|max:255',
            'ingresos'            => ['required', 'string', Rule::in(self::INGRESOS)],
            'tipo'                => ['required', 'string', Rule::in(self::TIPOS)],
            'consulta'            => 'required|string|min:30|max:5000',
            'archivos'            => 'nullable|array|max:5',
            'archivos.*'          => 'file|mimes:pdf|max:10240', // 10 MB por archivo
        ], [
            'required'              => 'Falta el campo :attribute.',
            'email'                 => 'El correo no es válido.',
            'titulo'                => 'titulo o tratamiento',
            'telefono.regex'        => 'El celular no es válido.',
            'ingresos.in'           => 'Elija un rango de ingresos de la lista.',
            'tipo.in'               => 'Elija el tema de su consulta: tributaria, contable u otros relacionados.',
            'consulta.min'          => 'Describa su consulta con un poco más de detalle.',
            'archivos.max'          => 'Puede adjuntar máximo 5 archivos.',
            'archivos.*.mimes'      => 'Solo se aceptan archivos PDF.',
            'archivos.*.max'        => 'Cada PDF puede pesar máximo 10 MB.',
        ], [
            'actividad_economica' => 'actividad económica',
            'telefono'            => 'celular',
        ]);

        $correo = mb_strtolower(trim($data['correo']));
        $telefono = Consultante::normalizarTelefono($data['telefono']);

        $resultado = DB::transaction(function () use ($data, $correo, $telefono, $request) {
            [$consultante, $conflicto] = $this->identificar($correo, $telefono, true);

            if ($conflicto) {
                return ['error' => 409, 'estado' => $this->estado(null, $conflicto)];
            }

            $consultante ??= new Consultante([
                'correo'           => $correo,
                'limite_consultas' => Consultante::LIMITE_PRUEBA,
            ]);

            if ($consultante->exists && $consultante->restantes() <= 0) {
                return ['error' => 403, 'estado' => $this->estado($consultante, null)];
            }

            // Se guardan los datos más recientes que dio la persona
            $consultante->fill([
                'nombres'              => $data['nombres'],
                'titulo'               => $data['titulo'],
                'ciudad'               => $data['ciudad'],
                'telefono'             => $data['telefono'],
                'telefono_normalizado' => $telefono,
                'cargo'                => $data['cargo'],
                'empresa'              => $data['empresa'],
                'actividad_economica'  => $data['actividad_economica'],
                'ingresos'             => $data['ingresos'],
            ]);
            $consultante->iniciarPruebaSiFalta();
            $consultante->save();

            $consulta = $consultante->consultas()->create([
                'consulta' => $data['consulta'],
                'tipo'     => $data['tipo'],
                'estado'   => 'pendiente',
            ]);

            // Disco 'local' = privado (storage/app/private), no se puede abrir desde la web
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

            return ['consulta_id' => $consulta->id] + $this->estado($consultante->fresh(), null);
        });

        if (isset($resultado['error'])) {
            $estado = $resultado['estado'];
            $codigos = ['conflicto' => 'DATOS_REGISTRADOS', 'vencida' => 'PRUEBA_VENCIDA', 'agotada' => 'LIMITE_ALCANZADO'];
            return response()->json([
                'success' => false,
                'codigo'  => $codigos[$estado['estado']] ?? 'LIMITE_ALCANZADO',
                'message' => $estado['message'] ?? 'Este correo ya no tiene consultas de prueba disponibles.',
            ] + $estado, $resultado['error']);
        }

        return response()->json(['success' => true] + $resultado, 201);
    }
}
