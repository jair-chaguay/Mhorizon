<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\MembresiaRegistroMail;
use App\Models\Consultante;
use App\Models\Membresia;
use App\Services\CuentaMiembro;
use App\Services\ValidadorRuc;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;

// Lo que usa el chat y el modal de la web para la membresía tributaria (sin sesión):
//  - registrar: crea la membresía con 30 días de prueba gratis y el usuario del Portal Cliente
//  - verificar: "Ingresar mi RUC" → dice si tiene la membresía activa y cuántas consultas le quedan
//  - consultar: envía una consulta contra la membresía del RUC
class MembresiaRegistroController extends Controller
{
    public const PERFILES = ['Gerente', 'Contador', 'Contador Ext', 'Administrativo', 'Otro'];

    // Lo que el chat necesita saber de una membresía (nada que no deba ver quien solo conoce el RUC)
    public static function estadoPublico(?Membresia $m): array
    {
        if (!$m) {
            return [
                'estado' => 'no_registrado', 'puede_consultar' => false, 'restantes' => 0,
                'limite' => Membresia::LIMITE, 'vence' => null, 'acceso_hasta' => null,
            ];
        }

        $estado = $m->estado();
        return [
            'estado'            => $estado,
            'puede_consultar'   => $m->puedeConsultar() && $m->restantes() > 0,
            'restantes'         => $m->puedeConsultar() ? $m->restantes() : 0,
            'limite'            => $m->limite(),
            'vence'             => $m->periodo_vence_at?->toIso8601String(),
            // Con varios meses pagados, cuándo vuelve a tener sus consultas del mes
            'se_renuevan'       => $m->consultasSeRenuevanAt()?->toIso8601String(),
            'acceso_hasta'      => $m->accesoHasta()->toIso8601String(),
            'es_prueba'         => $m->origen === 'prueba',
            'empresa'           => $m->empresa,
            'nombre'            => explode(' ', trim($m->nombre))[0],
            'correo_registrado' => Consultante::ocultarCorreo($m->correo),
            'solicitud'         => $m->solicitudPendiente(),
            'datos_completos'   => $m->datosCompletos(),
        ];
    }

    // ---------------------------------------------------------------- Registro

    // Los datos que se piden para tener usuario. Los usan la prueba gratis y la compra directa (SolicitudMembresiaController)
    public static function validarDatos(Request $request, array $ademas = []): array
    {
        $request->merge(['ruc' => Membresia::limpiarRuc($request->input('ruc'))]);

        return $request->validate($ademas + [
            'ruc'      => ['required', 'string', function ($atributo, $valor, $fallar) {
                if (!ValidadorRuc::valido($valor)) {
                    $fallar('Este RUC no es válido. Revise que esté escrito igual que en su certificado del SRI.');
                }
            }],
            'empresa'  => 'required|string|max:255',
            'nombre'   => 'required|string|max:255',
            'perfil'   => ['required', 'string', Rule::in(self::PERFILES)],
            'correo'   => 'required|email|max:255',
            'telefono' => ['required', 'string', 'max:20', 'regex:/^[0-9+\s()\-]{7,20}$/'],
            'ciudad'   => 'required|string|max:100',
            // Con su correo y esta contraseña entra al Portal Cliente
            'password' => ['required', 'string', 'min:8', 'max:72', 'regex:/[A-Za-zÁÉÍÓÚáéíóúÑñ]/', 'regex:/\d/'],
            'acepta'   => 'accepted',
        ], [
            'required'       => 'Falta el campo :attribute.',
            'email'          => 'El correo no es válido.',
            'telefono.regex' => 'El celular no es válido.',
            'perfil.in'      => 'Elija su perfil de la lista.',
            'password.min'   => 'La contraseña debe tener al menos 8 caracteres.',
            'password.max'   => 'La contraseña puede tener hasta 72 caracteres.',
            'password.regex' => 'La contraseña debe tener letras y números.',
            'acepta.accepted' => 'Debe aceptar los términos y condiciones y el aviso de privacidad para continuar.',
        ], ['telefono' => 'celular', 'ruc' => 'RUC', 'password' => 'contraseña']);
    }

    // Una membresía por RUC, por correo y por celular. Devuelve null si los tres están libres
    public static function repetido(string $ruc, string $correo, string $telefono): ?array
    {
        if (Membresia::where('ruc', $ruc)->exists()) {
            return ['error' => 409, 'codigo' => 'RUC_REGISTRADO',
                'message' => 'Este RUC ya tiene una membresía registrada. Elija “Ingresar mi RUC” para hacer su consulta.'];
        }
        if (Membresia::where('correo', $correo)->exists()) {
            return ['error' => 409, 'codigo' => 'CORREO_REGISTRADO',
                'message' => 'Este correo ya está registrado con otro RUC. Use otro correo o escríbanos y lo resolvemos.'];
        }
        if ($telefono !== '' && ($otra = Membresia::where('telefono_normalizado', $telefono)->first())) {
            return ['error' => 409, 'codigo' => 'CELULAR_REGISTRADO',
                'message' => 'Este celular ya está registrado con el correo ' . Consultante::ocultarCorreo($otra->correo) . '. Use ese correo o corrija su celular.'];
        }

        return null;
    }

    public function registrar(Request $request)
    {
        $data = self::validarDatos($request);

        $correo = mb_strtolower(trim($data['correo']));
        $telefono = Consultante::normalizarTelefono($data['telefono']);

        try {
            $resultado = DB::transaction(function () use ($data, $correo, $telefono) {
                if ($repetido = self::repetido($data['ruc'], $correo, $telefono)) {
                    return $repetido;
                }

                // La contraseña elegida solo se usa si la cuenta es nueva: nunca se cambia la de una cuenta que ya existe
                [$cuenta, $usuario] = CuentaMiembro::asegurar($data['nombre'], $correo, $data['perfil'], $data['password']);
                if ($cuenta === 'conflicto') {
                    return ['error' => 409, 'codigo' => 'CORREO_EN_USO',
                        'message' => 'Este correo ya pertenece a un usuario de MHORIZON. Use otro correo o escríbanos y lo resolvemos.'];
                }

                $ahora = now();
                $m = Membresia::create([
                    'usuario_id'           => $usuario->id,
                    'ruc'                  => $data['ruc'],
                    'nombre'               => trim($data['nombre']),
                    'empresa'              => trim($data['empresa']),
                    'correo'               => $correo,
                    'telefono'             => trim($data['telefono']),
                    'telefono_normalizado' => $telefono,
                    'ciudad'               => $data['ciudad'],
                    'perfil'               => $data['perfil'],
                    'origen'               => 'prueba',
                    'activa'               => true,
                    'limite_consultas'     => Membresia::LIMITE,
                    'periodo_inicia_at'    => $ahora,
                    'periodo_vence_at'     => $ahora->copy()->addDays(Membresia::DIAS_PRUEBA),
                ]);
                $m->registrar('registro', 'Prueba gratis de 30 días activada');

                return ['membresia' => $m, 'cuenta' => $cuenta];
            });
        } catch (QueryException $e) {
            // Dos registros a la vez con el mismo RUC o correo: gana el primero
            Log::warning('Registro de membresía repetido', ['error' => $e->getMessage()]);
            return response()->json(['success' => false, 'codigo' => 'RUC_REGISTRADO',
                'message' => 'Este RUC o este correo ya tiene una membresía registrada.'], 409);
        }

        if (isset($resultado['error'])) {
            return response()->json(['success' => false, 'codigo' => $resultado['codigo'], 'message' => $resultado['message']], $resultado['error']);
        }

        /** @var Membresia $m */
        $m = $resultado['membresia'];
        try {
            Mail::to($m->correo)->send(new MembresiaRegistroMail($m, true, $resultado['cuenta']));
            Mail::to('consultores@mhorizon.com.ec')->send(new MembresiaRegistroMail($m, false, $resultado['cuenta']));
        } catch (\Throwable $e) {
            Log::error('No se pudieron enviar los correos del registro de membresía', ['membresia' => $m->id, 'error' => $e->getMessage()]);
        }

        // Cuenta nueva: queda con la sesión iniciada (el sitio la reconoce y no vuelve a pedirle el RUC).
        // Si el correo ya tenía usuario no se abre sesión: entra con su contraseña de siempre.
        $sesion = null;
        if ($resultado['cuenta'] === 'creada' && $m->usuario) {
            $usuario = $m->usuario;
            $usuario->forceFill(['ultimo_acceso' => now()])->save();
            $sesion = ['token' => $usuario->createToken('MHorizonApp')->plainTextToken, 'usuario' => $usuario->fresh()];
        }

        return response()->json([
            'success' => true,
            'cuenta'  => $resultado['cuenta'],
            'ruc'     => $m->ruc,
            'correo'  => $m->correo,
            'sesion'  => $sesion,
        ] + self::estadoPublico($m), 201);
    }

    // ---------------------------------------------------------------- Activar, renovar o más consultas (desde el chat)

    public function solicitar(Request $request)
    {
        $request->merge(['ruc' => Membresia::limpiarRuc($request->input('ruc'))]);
        $data = $request->validate([
            'ruc'  => 'required|string|size:13',
            'tipo' => ['required', Rule::in(Membresia::SOLICITUDES)],
        ]);

        $m = Membresia::where('ruc', $data['ruc'])->first();
        if (!$m) {
            return response()->json(['message' => 'Este RUC no tiene una membresía registrada.', 'codigo' => 'RUC_NO_REGISTRADO'], 404);
        }

        return MiembroMembresiaController::registrarSolicitud($m, $data['tipo'], 'el chat de consulta tributaria');
    }

    // ---------------------------------------------------------------- "Ingresar mi RUC"

    public function verificar(Request $request)
    {
        $request->merge(['ruc' => Membresia::limpiarRuc($request->input('ruc'))]);
        $data = $request->validate(['ruc' => 'required|string|size:13'], [
            'ruc.required' => 'Escriba su RUC.',
            'ruc.size'     => 'El RUC debe tener 13 dígitos.',
        ]);

        return response()->json(self::estadoPublico(Membresia::where('ruc', $data['ruc'])->first()));
    }

    public function actualizarDatos(Request $request){
        $request->merge(['ruc' => Membresia::limpiarRuc($request->input('ruc'))]);
        $m = Membresia::where('ruc', $request->input('ruc'))->first();
        if (!$m){
            return response()->json(['message' => 'Este RUC no tiene una membresía registrada.'] + self::estadoPublico(null), 404);
        }
        // La primera vez se piden los datos que todavía faltan; después, lo que deje en blanco no cambia
        $falta = fn (string $campo) => blank($m->{$campo}) ? 'required' : 'nullable';
        $otroTipo = 'Otros';
        $otroRegimen = 'Otros regímenes especiales';

        $data = $request->validate([
            'ruc'                     => 'required|string|size:13',
            'actividad_economica'     => [$falta('actividad_economica'), 'string', 'min:3', 'max:255'],
            'ingresos'                => ['nullable', 'string', Rule::in(ConsultaTributariaController::INGRESOS)],
            'tipo_contribuyente'      => [$falta('tipo_contribuyente'), 'string', Rule::in(Membresia::TIPOS_CONTRIBUYENTE)],
            'tipo_contribuyente_otro' => ['nullable', 'string', 'max:120', "required_if:tipo_contribuyente,{$otroTipo}"],
            'regimen_tributario'      => [$falta('regimen_tributario'), 'string', Rule::in(Membresia::REGIMENES)],
            'regimen_otro'            => ['nullable', 'string', 'max:120', "required_if:regimen_tributario,{$otroRegimen}"],
            'condiciones'             => 'nullable|array|max:' . count(Membresia::CONDICIONES),
            'condiciones.*'           => ['string', 'distinct', Rule::in(Membresia::CONDICIONES)],
            'info_adicional'          => 'nullable|string|max:1000',
        ], [
            'actividad_economica.required'     => 'Escriba la actividad económica de su empresa.',
            'actividad_economica.min'          => 'Describa la actividad económica con un poco más de detalle.',
            'ingresos.in'                      => 'Elija un rango de ingresos de la lista.',
            'tipo_contribuyente.required'      => 'Elija el tipo de contribuyente de su empresa.',
            'tipo_contribuyente.in'            => 'Elija un tipo de contribuyente de la lista.',
            'tipo_contribuyente_otro.required_if' => 'Especifique el tipo de contribuyente.',
            'regimen_tributario.required'      => 'Elija el régimen tributario de su empresa.',
            'regimen_tributario.in'            => 'Elija un régimen tributario de la lista.',
            'regimen_otro.required_if'         => 'Especifique el régimen tributario.',
            'condiciones.*.in'                 => 'Elija las condiciones de la lista.',
            'info_adicional.max'               => 'La información adicional puede tener hasta 1000 caracteres.',
        ]);

        $tipo = $data['tipo_contribuyente'] ?? '';
        if ($tipo === $otroTipo) {
            $tipo .= ': ' . trim($data['tipo_contribuyente_otro']);
        }
        $regimen = $data['regimen_tributario'] ?? '';
        if ($regimen === $otroRegimen) {
            $regimen .= ': ' . trim($data['regimen_otro']);
        }

        $cambios = array_filter([
            'actividad_economica' => trim($data['actividad_economica'] ?? ''),
            'ingresos'            => $data['ingresos'] ?? '',
            'tipo_contribuyente'  => $tipo,
            'regimen_tributario'  => $regimen,
            'info_adicional'      => trim($data['info_adicional'] ?? ''),
        ], fn ($v) => $v !== '');

        // Las condiciones se envían completas (también vacías, si ninguna aplica); en el orden de la lista
        if ($request->has('condiciones')) {
            $elegidas = array_values(array_intersect(Membresia::CONDICIONES, $data['condiciones'] ?? []));
            if ($elegidas !== ($m->condiciones ?? [])) {
                $cambios['condiciones'] = $elegidas ?: null;
            }
        }

        if (!$cambios && $m->datosCompletos()) {
            return response()->json(['message' => 'Escriba al menos un dato para actualizar.'], 422);
        }

        $m->forceFill($cambios)->save();
        $m->registrar('datos', 'Actualizó la información de su empresa desde el chat');

        return response()->json(['success' => true] + self::estadoPublico($m));
    }

    // ---------------------------------------------------------------- Consulta de un miembro

    public function consultar(Request $request)
    {
        $request->merge(['ruc' => Membresia::limpiarRuc($request->input('ruc'))]);

        $data = $request->validate([
            'ruc'        => 'required|string|size:13',
            // El chat ya no pide el tema: si no llega, la consulta queda como tributaria y contable
            'tipo'       => ['nullable', 'string', Rule::in(ConsultaTributariaController::TIPOS)],
            'consulta'   => 'required|string|min:30|max:5000',
            'archivos'   => 'nullable|array|max:5',
            'archivos.*' => 'file|mimes:pdf|max:10240', // 10 MB por archivo
        ], [
            'required'         => 'Falta el campo :attribute.',
            'tipo.in'          => 'Elija el tema de su consulta: tributaria, contable u otros relacionados.',
            'consulta.min'     => 'Describa su consulta con un poco más de detalle.',
            'archivos.max'     => 'Puede adjuntar máximo 5 archivos.',
            'archivos.*.mimes' => 'Solo se aceptan archivos PDF.',
            'archivos.*.max'   => 'Cada PDF puede pesar máximo 10 MB.',
        ]);

        $resultado = DB::transaction(function () use ($data, $request) {
            $m = Membresia::where('ruc', $data['ruc'])->lockForUpdate()->first();

            if (!$m) {
                return ['error' => 404, 'codigo' => 'RUC_NO_REGISTRADO', 'message' => 'Este RUC no tiene una membresía registrada.', 'm' => null];
            }
            if (!$m->puedeConsultar()) {
                $estado = $m->estado();
                $codigo = match (true) {
                    $estado === 'desactivada'  => 'SUSCRIPCION_DESACTIVADA',
                    $m->origen === 'prueba'    => 'PRUEBA_VENCIDA',
                    default                    => 'SUSCRIPCION_VENCIDA',
                };
                return ['error' => 403, 'codigo' => $codigo, 'message' => 'Esta membresía no está activa.', 'm' => $m];
            }
            if ($m->restantes() <= 0) {
                return ['error' => 403, 'codigo' => 'LIMITE_ALCANZADO', 'message' => 'Ya usó las consultas de este período.', 'm' => $m];
            }

            // La persona que consulta es la registrada en la membresía: sus datos salen de ahí
            $consultante = Consultante::firstOrNew(['correo' => $m->correo]);
            $consultante->fill([
                'nombres'              => $m->nombre,
                'ciudad'               => $m->ciudad,
                'telefono'             => $m->telefono,
                'telefono_normalizado' => $m->telefono_normalizado,
                'cargo'                => $m->perfil,
                'empresa'              => $m->empresa,
                'actividad_economica'  => $m->actividad_economica ?? $consultante->actividad_economica,
                'ingresos'             => $m->ingresos ?? $consultante->ingresos,
                'limite_consultas'     => $m->limite_consultas,
                'prueba_inicia_at'     => $m->periodo_inicia_at,
                'prueba_vence_at'      => $m->periodo_vence_at,
            ])->save();

            $consulta = $consultante->consultas()->create([
                'membresia_id' => $m->id,
                // El especialista lee el perfil de la empresa al final de la consulta
            'consulta'     => trim($data['consulta']) . (($perfil = $m->perfilTexto()) ? "\n\nPerfil de la empresa:\n" . $perfil : ''),
                'tipo'         => $data['tipo'] ?? 'tributaria_contable',
                'estado'       => 'pendiente',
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

            return ['consulta_id' => $consulta->id, 'm' => $m->fresh()];
        });

        if (isset($resultado['error'])) {
            return response()->json([
                'success' => false,
                'codigo'  => $resultado['codigo'],
                'message' => $resultado['message'],
            ] + self::estadoPublico($resultado['m']), $resultado['error']);
        }

        return response()->json(['success' => true, 'consulta_id' => $resultado['consulta_id']] + self::estadoPublico($resultado['m']), 201);
    }
}
