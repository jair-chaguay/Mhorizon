<?php

namespace Tests\Feature;

use App\Models\Cliente;
use App\Models\Consultante;
use App\Models\ConsultaTributaria;
use App\Models\Membresia;
use App\Models\Usuario;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// El correo de contacto de un cliente y el correo personal de un colaborador solo reciben avisos:
// nunca sirven para ingresar ni llevan a la cuenta de otra persona.
class AccesoCorreoTest extends TestCase
{
    private const SEPARAR = 'database/migrations/2026_12_22_100000_separar_correos_de_acceso.php';

    protected function setUp(): void
    {
        parent::setUp();
        $this->artisan('migrate:fresh', ['--path' => [
            'database/migrations/2026_12_03_100000_create_consultas_tributarias_table.php',
            'database/migrations/2026_12_05_100000_add_revision_intranet_a_consultas.php',
            'database/migrations/2026_12_08_100000_prueba_consultas.php',
            'database/migrations/2026_12_10_100000_add_titulo_ciudad_a_consultantes.php',
            'database/migrations/2026_12_11_100000_seguimiento_consultas.php',
            'database/migrations/2026_12_15_100000_add_usuario_a_consultas.php',
            'database/migrations/2026_12_16_100000_create_membresias_table.php',
            'database/migrations/2026_12_17_100000_add_solicitud_a_membresias.php',
            'database/migrations/2026_12_17_110000_add_aviso_fin_a_membresias.php',
            'database/migrations/2026_12_18_100000_add_datos_empresa_a_membresias.php',
            'database/migrations/2026_12_19_100000_add_aviso_vence_a_membresias.php',
            'database/migrations/2026_12_21_100000_add_perfil_tributario_a_membresias.php',
            'database/migrations/2026_12_24_120000_solicitudes_membresia.php',
            'database/migrations/2026_03_20_230947_create_personal_access_tokens_table.php',
        ]]);

        // Tablas mínimas (sus migraciones usan SQL propio de MySQL). El correo empieza único, como en el servidor.
        Schema::create('roles', function (Blueprint $t) {
            $t->id();
            $t->string('nombre')->nullable();
            $t->timestamps();
        });
        DB::table('roles')->insert([['id' => 1], ['id' => 2], ['id' => 3], ['id' => 4]]);
        Schema::create('clientes', function (Blueprint $t) {
            $t->id();
            $t->string('razon_social_nombres')->nullable();
            $t->string('identificacion')->nullable();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('cliente_gestor', function (Blueprint $t) {
            $t->unsignedBigInteger('cliente_id');
            $t->unsignedBigInteger('usuario_id');
        });
        Schema::create('representantes', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('cliente_id');
            $t->string('nombre')->nullable();
            $t->string('correo')->nullable();
            $t->timestamps();
        });
        Schema::create('usuarios', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('rol_id');
            $t->unsignedBigInteger('cliente_id')->nullable();
            $t->string('nombre')->nullable();
            $t->string('apellido')->nullable();
            $t->string('correo')->unique();
            $t->string('correo_personal')->nullable()->unique();
            $t->string('password_hash');
            $t->string('cargo')->nullable();
            $t->boolean('activo')->default(true);
            $t->timestamp('ultimo_acceso')->nullable();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('password_reset_tokens', function (Blueprint $t) {
            $t->string('email')->primary();
            $t->string('token');
            $t->timestamp('created_at')->nullable();
        });

        Mail::fake();
    }

    private function separar(): void
    {
        $this->artisan('migrate', ['--path' => self::SEPARAR])->assertSuccessful();
    }

    // Cliente del Directorio: ingresa con su RUC; su correo es de contacto
    private function cliente(array $cambios = []): Usuario
    {
        DB::table('clientes')->insert(['id' => 1, 'razon_social_nombres' => 'Agrícola El Rosal S.A.', 'identificacion' => '0190987654001']);
        return Usuario::create($cambios + [
            'rol_id' => 2, 'cliente_id' => 1, 'nombre' => 'Representante', 'apellido' => 'Cliente',
            'correo' => 'contador@elrosal.ec', 'password_hash' => Hash::make('Rosal2026'), 'activo' => true,
        ]);
    }

    private function colaborador(array $cambios = []): Usuario
    {
        return Usuario::create($cambios + [
            'rol_id' => 1, 'nombre' => 'Ana', 'apellido' => 'Torres', 'correo' => 'atorres@mhorizon.com.ec',
            'correo_personal' => 'ana@gmail.com', 'password_hash' => Hash::make('Equipo2026'), 'activo' => true,
        ]);
    }

    private function registro(array $cambios = []): array
    {
        return $cambios + [
            'ruc' => '0992345678001', 'empresa' => 'Comercial Andina S.A.', 'nombre' => 'María Fernanda López', 'perfil' => 'Contador',
            'correo' => 'contador@elrosal.ec', 'telefono' => '099 123 4567', 'ciudad' => 'Guayaquil', 'password' => 'Andina2026', 'acepta' => true,
        ];
    }

    private function ingresar(string $usuario, string $clave)
    {
        $this->app['auth']->forgetGuards();
        return $this->postJson('/api/login', ['usuario' => $usuario, 'password' => $clave]);
    }

    private function consultaSinMembresia(string $correo, $cuando = null): ConsultaTributaria
    {
        $c = Consultante::firstOrCreate(['correo' => $correo], [
            'nombres' => 'Persona', 'telefono' => (string) random_int(990000000, 999999999), 'cargo' => 'Contador', 'empresa' => 'X',
        ]);
        $consulta = ConsultaTributaria::create(['consultante_id' => $c->id, 'consulta' => 'Una consulta suficientemente larga.', 'tipo' => 'tributaria']);
        $consulta->forceFill(['created_at' => $cuando ?? now()->subDays(10)])->save();
        return $consulta;
    }

    // ------------------------------------------------------------------ El caso que se reportó

    public function test_registrarse_con_el_correo_de_contacto_de_un_cliente_crea_una_cuenta_aparte(): void
    {
        $this->separar();
        $cliente = $this->cliente();
        $this->consultaSinMembresia('contador@elrosal.ec');

        $r = $this->postJson('/api/membresia/registro', $this->registro())->assertCreated()->assertJsonPath('cuenta', 'creada');
        $nueva = Membresia::firstOrFail()->usuario;
        $this->assertNotSame($cliente->id, $nueva->id);
        $this->assertSame(4, (int) $nueva->rol_id);
        $this->assertNull($nueva->cliente_id);

        // Con ese correo se entra a la cuenta nueva; la contraseña del cliente no sirve con él
        $this->ingresar('contador@elrosal.ec', 'Andina2026')->assertOk()->assertJsonPath('usuario.id', $nueva->id);
        $this->ingresar('contador@elrosal.ec', 'Rosal2026')->assertUnauthorized();
        $this->ingresar('0992345678001', 'Rosal2026')->assertUnauthorized();
        // El cliente sigue entrando con su RUC, y nada cambió en su cuenta
        $this->ingresar('0190987654001', 'Rosal2026')->assertOk()->assertJsonPath('usuario.id', $cliente->id);
        $this->assertSame('contador@elrosal.ec', $cliente->fresh()->correo);

        // Cada portal muestra solo lo suyo
        $this->withToken($r->json('sesion.token'))->getJson('/api/sesion')->assertOk()
            ->assertJsonPath('tipo', 'miembro')->assertJsonPath('empresa', 'Comercial Andina S.A.');
        $this->withToken($r->json('sesion.token'))->getJson('/api/mis-consultas')->assertOk()->assertExactJson([]);
        $this->app['auth']->forgetGuards();
        Sanctum::actingAs($cliente);
        $this->getJson('/api/mi-membresia')->assertOk()->assertJsonPath('membresia', null);
    }

    public function test_la_misma_contrasena_tampoco_lleva_a_la_cuenta_del_cliente(): void
    {
        $this->separar();
        $this->cliente();
        $this->postJson('/api/membresia/registro', $this->registro(['password' => 'Rosal2026']))->assertCreated();
        $nueva = Membresia::firstOrFail()->usuario;

        $this->ingresar('contador@elrosal.ec', 'Rosal2026')->assertOk()->assertJsonPath('usuario.id', $nueva->id)->assertJsonPath('usuario.cliente_id', null);
    }

    public function test_el_correo_de_contacto_del_cliente_no_sirve_para_ingresar(): void
    {
        $this->cliente();
        $this->ingresar('contador@elrosal.ec', 'Rosal2026')->assertUnauthorized();
        $this->ingresar('0190987654001', 'Rosal2026')->assertOk();
    }

    // ------------------------------------------------------------------ Correo personal del equipo

    public function test_el_correo_personal_de_un_colaborador_solo_recibe_avisos(): void
    {
        $this->separar();
        $ana = $this->colaborador();
        $this->ingresar('ana@gmail.com', 'Equipo2026')->assertUnauthorized();
        $this->ingresar('atorres@mhorizon.com.ec', 'Equipo2026')->assertOk()->assertJsonPath('usuario.id', $ana->id);

        // Quien se registre con ese correo, incluso con la misma contraseña, entra a su propia cuenta
        $this->postJson('/api/membresia/registro', $this->registro(['correo' => 'ana@gmail.com', 'password' => 'Equipo2026']))->assertCreated();
        $this->ingresar('ana@gmail.com', 'Equipo2026')->assertOk()->assertJsonPath('usuario.rol_id', 4);
        $this->postJson('/api/auth/forgot-password', ['email' => 'atorres@mhorizon.com.ec'])->assertOk();
    }

    public function test_el_correo_personal_no_recupera_la_contrasena_ni_muestra_consultas(): void
    {
        $this->colaborador();
        $this->postJson('/api/auth/forgot-password', ['email' => 'ana@gmail.com'])->assertNotFound();

        $cliente = $this->cliente(['correo_personal' => 'dueno@gmail.com']);
        $this->consultaSinMembresia('dueno@gmail.com');
        $mia = $this->consultaSinMembresia('contador@elrosal.ec');
        Sanctum::actingAs($cliente);
        $this->assertSame([$mia->id], collect($this->getJson('/api/mis-consultas')->assertOk()->json())->pluck('id')->all());
    }

    // ------------------------------------------------------------------ Recuperar la contraseña

    public function test_recuperar_la_contrasena_cambia_la_cuenta_que_ingresa_con_ese_correo(): void
    {
        $this->separar();
        $cliente = $this->cliente();
        $this->postJson('/api/membresia/registro', $this->registro())->assertCreated();
        DB::table('password_reset_tokens')->insert(['email' => 'contador@elrosal.ec', 'token' => Hash::make('abc'), 'created_at' => now()]);

        $this->postJson('/api/auth/reset-password', [
            'email' => 'contador@elrosal.ec', 'token' => 'abc', 'password' => 'Nueva2026x', 'password_confirmation' => 'Nueva2026x',
        ])->assertOk();

        $this->assertTrue(Hash::check('Rosal2026', $cliente->fresh()->password_hash));
        $this->ingresar('contador@elrosal.ec', 'Nueva2026x')->assertOk()->assertJsonPath('usuario.rol_id', 4);
        $this->ingresar('0190987654001', 'Nueva2026x')->assertUnauthorized();
    }

    // ------------------------------------------------------------------ Correos repetidos

    public function test_dos_cuentas_que_ingresan_con_correo_no_lo_comparten(): void
    {
        $this->separar();
        $this->cliente();
        $this->colaborador();
        $token = $this->postJson('/api/membresia/registro', $this->registro(['correo' => 'maria@andina.com']))->assertCreated()->json('sesion.token');

        // Un miembro no puede tomar el correo de un colaborador ni uno que ya tiene consultas de otra persona
        $this->consultaSinMembresia('tercero@otra.ec');
        foreach (['atorres@mhorizon.com.ec', 'tercero@otra.ec'] as $ajeno) {
            $this->withToken($token)->putJson('/api/mi-cuenta', ['password_actual' => 'Andina2026', 'correo' => $ajeno])
                ->assertUnprocessable()->assertJsonValidationErrors(['correo']);
        }
        $this->withToken($token)->putJson('/api/mi-cuenta', ['password_actual' => 'Andina2026', 'correo' => 'maria.lopez@andina.com'])->assertOk();

        // Gestor de usuarios: el correo de contacto de un cliente sí; el de otra cuenta que ingresa con él, no
        $this->app['auth']->forgetGuards();
        Sanctum::actingAs($this->colaborador(['rol_id' => 3, 'correo' => 'admin@mhorizon.com.ec', 'correo_personal' => null]));
        $nuevo = ['rol_id' => 1, 'nombre' => 'Luis', 'apellido' => 'Mora', 'password' => 'Equipo2027'];
        $this->postJson('/api/usuario', $nuevo + ['correo' => 'maria.lopez@andina.com'])->assertStatus(400);
        $this->postJson('/api/usuario', $nuevo + ['correo' => 'contador@elrosal.ec'])->assertCreated();
        $this->ingresar('contador@elrosal.ec', 'Equipo2027')->assertOk()->assertJsonPath('usuario.rol_id', 1);
    }

    public function test_el_correo_de_contacto_no_se_repite_entre_clientes_ni_pasa_a_ser_de_acceso_si_ya_lo_usa_otro(): void
    {
        $this->separar();
        $cliente = $this->cliente();
        DB::table('clientes')->insert(['id' => 2, 'razon_social_nombres' => 'Otra S.A.', 'identificacion' => '1790012345001']);
        Usuario::create(['rol_id' => 2, 'cliente_id' => 2, 'nombre' => 'R', 'correo' => 'pagos@otra.ec', 'password_hash' => 'x', 'activo' => true]);
        $this->postJson('/api/membresia/registro', $this->registro())->assertCreated();
        $this->app['auth']->forgetGuards();
        $gestor = $this->colaborador(['rol_id' => 3]);
        DB::table('cliente_gestor')->insert(['cliente_id' => 1, 'usuario_id' => $gestor->id]);
        Sanctum::actingAs($gestor);

        // Dos clientes no comparten el correo de contacto, porque con él se recupera la contraseña.
        // El suyo se puede guardar sin cambios aunque otra persona ya ingrese con ese mismo correo.
        $this->putJson('/api/cliente/1', ['correo' => 'pagos@otra.ec'])->assertStatus(400);
        $this->putJson('/api/cliente/1', ['correo' => 'contador@elrosal.ec'])->assertOk();

        // El equipo no puede dar acceso por correo al cliente mientras otra persona ingrese con ese mismo correo
        Membresia::query()->update(['correo' => 'maria@andina.com']);
        $this->postJson('/api/membresias', [
            'usuario_id' => $cliente->id, 'ruc' => '0190987654001', 'empresa' => 'Agrícola El Rosal S.A.', 'nombre' => 'Jorge Mendieta',
            'perfil' => 'Gerente', 'telefono' => '0980000009', 'ciudad' => 'Cuenca', 'origen' => 'pago', 'dias' => 30,
        ])->assertStatus(409);
    }

    // ------------------------------------------------------------------ Cuentas que ya estaban mezcladas

    public function test_la_migracion_separa_las_membresias_que_quedaron_en_la_cuenta_de_un_cliente(): void
    {
        $cliente = $this->cliente();
        $datos = fn (string $ruc, string $correo, string $tel) => [
            'usuario_id' => $cliente->id, 'ruc' => $ruc, 'nombre' => 'María Fernanda López', 'empresa' => 'Comercial Andina S.A.', 'correo' => $correo,
            'telefono' => $tel, 'telefono_normalizado' => $tel, 'ciudad' => 'Guayaquil', 'perfil' => 'Contador', 'origen' => 'prueba', 'activa' => true,
            'limite_consultas' => 10, 'periodo_inicia_at' => now(), 'periodo_vence_at' => now()->addDays(30),
        ];
        // Registro hecho por otra empresa con el correo del cliente
        $mezclada = Membresia::create($datos('0992345678001', 'contador@elrosal.ec', '991234567'));
        $mezclada->registrar('registro', 'Prueba gratis de 30 días activada');
        // La que añadió el equipo a propósito para ese cliente no se toca
        $delEquipo = Membresia::create($datos('1790012345001', 'otro@elrosal.ec', '987654321'));
        $delEquipo->registrar('registro', 'Añadida por el equipo: 30 días', 99);
        // Tampoco la de su propio RUC
        $propia = Membresia::create($datos('0190987654001', 'propio@elrosal.ec', '981112233'));
        $propia->registrar('registro', 'Prueba gratis de 30 días activada');

        $this->separar();

        $nueva = $mezclada->fresh()->usuario;
        $this->assertNotSame($cliente->id, $nueva->id);
        $this->assertSame([4, null, 'contador@elrosal.ec'], [(int) $nueva->rol_id, $nueva->cliente_id, $nueva->correo]);
        $this->assertSame($cliente->id, $delEquipo->fresh()->usuario_id);
        $this->assertSame($cliente->id, $propia->fresh()->usuario_id);
        $this->ingresar('0992345678001', 'Rosal2026')->assertUnauthorized();
        $this->ingresar('0190987654001', 'Rosal2026')->assertOk();
    }

    public function test_antes_de_la_migracion_el_registro_se_rechaza_sin_entrar_a_la_cuenta_del_cliente(): void
    {
        $this->cliente();
        $this->postJson('/api/membresia/registro', $this->registro())->assertStatus(409)->assertJsonPath('codigo', 'CORREO_EN_USO');
        $this->assertSame(0, Membresia::count());
        $this->assertSame(1, Usuario::count());
    }
}
