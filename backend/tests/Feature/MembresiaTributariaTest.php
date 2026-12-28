<?php

namespace Tests\Feature;

use App\Mail\MembresiaRegistroMail;
use App\Mail\MembresiaActivadaMail;
use App\Mail\MembresiaSolicitudMail;
use App\Models\Consultante;
use App\Models\ConsultaTributaria;
use App\Models\Membresia;
use App\Models\Usuario;
use App\Services\ValidadorRuc;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Membresía tributaria: registro con 30 días de prueba, "Ingresar mi RUC", 10 consultas por período sin acumular,
// activación manual con 30 días + 10 de plazo y el panel de la intranet.
class MembresiaTributariaTest extends TestCase
{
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

        // Tabla mínima de usuarios (su migración usa SQL propio de MySQL)
        Schema::create('usuarios', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('rol_id');
            $t->unsignedBigInteger('cliente_id')->nullable();
            $t->string('nombre')->nullable();
            $t->string('apellido')->nullable();
            $t->string('correo')->unique();
            $t->string('correo_personal')->nullable();
            $t->string('password_hash');
            $t->string('cargo')->nullable();
            $t->boolean('activo')->default(true);
            $t->timestamp('ultimo_acceso')->nullable();
            $t->timestamps();
            $t->softDeletes();
        });

        Mail::fake();
        \Storage::fake('local');
    }

    private function registro(array $cambios = []): array
    {
        return array_merge([
            'ruc'      => '0992345678001',
            'empresa'  => 'Comercial Andina S.A.',
            'nombre'   => 'María Fernanda López',
            'perfil'   => 'Gerente',
            'correo'   => 'maria@andina.com',
            'telefono' => '099 123 4567',
            'ciudad'   => 'Guayaquil',
            'password' => 'Andina2026',
            'acepta'   => true,
        ], $cambios);
    }

    private function consulta(string $ruc = '0992345678001', array $cambios = []): array
    {
        return array_merge([
            'ruc'      => $ruc,
            'tipo'     => 'tributaria',
            'consulta' => 'Recibimos una notificación del SRI por diferencias en el IVA de 2026, ¿qué hacemos?',
        ], $cambios);
    }

    private function personal(int $rol = 3): Usuario
    {
        return Usuario::create([
            'rol_id' => $rol, 'nombre' => 'Rosa', 'apellido' => 'Vera', 'correo' => "rol{$rol}@mhorizon.com.ec",
            'password_hash' => 'x', 'activo' => true,
        ]);
    }

    private function registrar(array $cambios = []): Membresia
    {
        $this->postJson('/api/membresia/registro', $this->registro($cambios))->assertCreated();
        return Membresia::where('ruc', $cambios['ruc'] ?? '0992345678001')->firstOrFail();
    }

    // ------------------------------------------------------------------ Registro

    public function test_registro_activa_30_dias_de_prueba_y_crea_el_usuario(): void
    {
        $r = $this->postJson('/api/membresia/registro', $this->registro())->assertCreated();
        $r->assertJson(['success' => true, 'estado' => 'prueba', 'restantes' => 10, 'limite' => 10, 'cuenta' => 'creada']);

        $m = Membresia::first();
        $this->assertSame('0992345678001', $m->ruc);
        $this->assertSame('prueba', $m->origen);
        $this->assertTrue($m->periodo_vence_at->isSameDay(now()->addDays(30)));
        $this->assertNull($m->gracia_hasta_at);
        $this->assertSame('0991234567', $m->telefono_normalizado);

        $u = Usuario::where('correo', 'maria@andina.com')->first();
        $this->assertSame(4, (int) $u->rol_id);
        // Entra al Portal Cliente con la contraseña que eligió
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('Andina2026', $u->password_hash));
        $this->assertSame($u->id, $m->usuario_id);
        $this->assertSame('registro', $m->eventos()->first()->tipo);

        // Aviso al cliente y al equipo
        Mail::assertSent(MembresiaRegistroMail::class, fn ($mail) => $mail->hasTo('maria@andina.com') && $mail->paraCliente);
        Mail::assertSent(MembresiaRegistroMail::class, fn ($mail) => $mail->hasTo('consultores@mhorizon.com.ec') && !$mail->paraCliente);
    }

    public function test_datos_invalidos(): void
    {
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '123']))->assertStatus(422)->assertJsonValidationErrors(['ruc']);
        // Provincia inexistente
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '9992345678001']))->assertStatus(422)->assertJsonValidationErrors(['ruc']);
        // El RUC se acepta con espacios o guiones
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '0992345678 001']))->assertCreated();
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '1790012345001', 'correo' => 'otra@x.com', 'telefono' => '0988888888', 'acepta' => false]))
            ->assertStatus(422)->assertJsonValidationErrors(['acepta']);
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '1790012345001', 'correo' => 'otra@x.com', 'telefono' => '0988888888', 'perfil' => 'Dios']))
            ->assertStatus(422)->assertJsonValidationErrors(['perfil']);
        // Contraseña: 8 caracteres o más, con letras y números
        foreach (['', 'corta1', 'solosletras', '1234567890'] as $clave) {
            $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '1790012345001', 'correo' => 'otra@x.com', 'telefono' => '0988888888', 'password' => $clave]))
                ->assertStatus(422)->assertJsonValidationErrors(['password']);
        }
    }

    public function test_un_ruc_un_correo_un_celular(): void
    {
        $this->registrar();

        $this->postJson('/api/membresia/registro', $this->registro(['correo' => 'otro@x.com', 'telefono' => '0980000001']))
            ->assertStatus(409)->assertJson(['codigo' => 'RUC_REGISTRADO']);
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '1790012345001', 'telefono' => '0980000001']))
            ->assertStatus(409)->assertJson(['codigo' => 'CORREO_REGISTRADO']);
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '1790012345001', 'correo' => 'otro@x.com', 'telefono' => '+593 99 123 4567']))
            ->assertStatus(409)->assertJson(['codigo' => 'CELULAR_REGISTRADO']);

        $this->assertSame(1, Membresia::count());
        $this->assertSame(1, Usuario::count());
    }

    public function test_no_toca_la_cuenta_de_personal(): void
    {
        $p = $this->personal(3);
        $this->postJson('/api/membresia/registro', $this->registro(['correo' => $p->correo]))
            ->assertStatus(409)->assertJson(['codigo' => 'CORREO_EN_USO']);
        $this->assertSame(0, Membresia::count());
        $this->assertSame(3, (int) $p->fresh()->rol_id);
    }

    public function test_reutiliza_la_cuenta_de_miembro_que_ya_existia(): void
    {
        // Alguien que ya pagó por PayPhone y tiene su usuario de miembro
        $u = Usuario::create(['rol_id' => 4, 'nombre' => 'María', 'apellido' => 'López', 'correo' => 'maria@andina.com', 'password_hash' => 'x', 'activo' => true]);
        $this->postJson('/api/membresia/registro', $this->registro())->assertCreated()->assertJson(['cuenta' => 'existente']);
        $this->assertSame($u->id, Membresia::first()->usuario_id);
        $this->assertSame(1, Usuario::count());
        // Nunca se cambia la contraseña de una cuenta que ya existe
        $this->assertSame('x', $u->fresh()->password_hash);
    }

    // ------------------------------------------------------------------ Ingresar mi RUC

    public function test_ingresar_ruc(): void
    {
        $this->postJson('/api/membresia/ruc', ['ruc' => '0992345678001'])->assertOk()->assertJson(['estado' => 'no_registrado', 'puede_consultar' => false]);

        $this->registrar();
        $this->postJson('/api/membresia/ruc', ['ruc' => '0992345678001'])->assertOk()
            ->assertJson(['estado' => 'prueba', 'puede_consultar' => true, 'restantes' => 10, 'limite' => 10, 'correo_registrado' => 'ma•••@andina.com', 'nombre' => 'María']);
        $this->postJson('/api/membresia/ruc', ['ruc' => '099'])->assertStatus(422);
    }

    // ------------------------------------------------------------------ Consultas

    public function test_una_consulta_descuenta_y_queda_ligada_a_la_membresia(): void
    {
        $m = $this->registrar();

        $r = $this->postJson('/api/membresia/consulta', $this->consulta() + [
            'archivos' => [UploadedFile::fake()->create('notificacion.pdf', 100, 'application/pdf')],
        ])->assertCreated();
        $r->assertJson(['success' => true, 'restantes' => 9, 'limite' => 10]);

        $c = ConsultaTributaria::first();
        $this->assertSame($m->id, (int) $c->membresia_id);
        $this->assertSame('pendiente', $c->estado);
        $this->assertSame('maria@andina.com', $c->consultante->correo);
        $this->assertSame('Comercial Andina S.A.', $c->consultante->empresa);
        $this->assertCount(1, $c->archivos);
        $this->assertSame(9, $m->fresh()->restantes());
    }

    public function test_tope_de_10_consultas_por_periodo(): void
    {
        // El límite de envíos por minuto es aparte; aquí se prueba el de 10 consultas por período
        $this->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class);
        $this->registrar();
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        }
        $this->postJson('/api/membresia/consulta', $this->consulta())
            ->assertStatus(403)->assertJson(['codigo' => 'LIMITE_ALCANZADO', 'restantes' => 0]);
        $this->assertSame(10, ConsultaTributaria::count());
    }

    public function test_consulta_con_datos_incompletos_o_ruc_desconocido(): void
    {
        $this->registrar();
        $this->postJson('/api/membresia/consulta', $this->consulta('0992345678001', ['consulta' => 'corta']))->assertStatus(422)->assertJsonValidationErrors(['consulta']);
        $this->postJson('/api/membresia/consulta', $this->consulta('0992345678001', ['tipo' => 'otra']))->assertStatus(422)->assertJsonValidationErrors(['tipo']);
        $this->postJson('/api/membresia/consulta', $this->consulta('1790012345001'))->assertStatus(404)->assertJson(['codigo' => 'RUC_NO_REGISTRADO']);
        $this->assertSame(0, ConsultaTributaria::count());
    }

    public function test_la_prueba_se_desactiva_sola_a_los_30_dias(): void
    {
        $m = $this->registrar();

        $this->travelTo(now()->addDays(29));
        $this->assertSame('prueba', $m->fresh()->estado());
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();

        $this->travelTo(now()->addDays(2)); // día 31
        $this->assertSame('vencida', $m->fresh()->estado());
        $this->postJson('/api/membresia/ruc', ['ruc' => $m->ruc])->assertJson(['estado' => 'vencida', 'puede_consultar' => false]);
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertStatus(403)->assertJson(['codigo' => 'PRUEBA_VENCIDA']);
        $this->travelBack();
    }

    // ------------------------------------------------------------------ Activación manual (pago)

    public function test_el_pago_da_30_dias_mas_10_de_plazo_y_las_consultas_no_se_acumulan(): void
    {
        $m = $this->registrar();
        $admin = $this->personal(1);

        // Usó 3 de la prueba y se venció
        for ($i = 0; $i < 3; $i++) {
            $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        }
        $this->travelTo(now()->addDays(31));
        $this->assertSame('vencida', $m->fresh()->estado());

        Sanctum::actingAs($admin);
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago'])->assertOk()
            ->assertJsonPath('membresia.estado', 'activa')->assertJsonPath('membresia.usadas', 0);

        $m = $m->fresh();
        $this->assertSame('pago', $m->origen);
        $this->assertTrue($m->periodo_vence_at->isSameDay(now()->addDays(30)));
        $this->assertTrue($m->gracia_hasta_at->isSameDay(now()->addDays(40)));
        $this->assertSame(10, $m->restantes()); // 10 nuevas, no 7 + 10
        $this->assertSame('pago', $m->eventos()->first()->tipo);
        $this->assertSame($admin->id, (int) $m->eventos()->first()->usuario_id);

        // Día 31 del período pagado: en el plazo de pago, todavía puede consultar
        $this->travelTo(now()->addDays(31));
        $this->assertSame('por_renovar', $m->fresh()->estado());
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();

        // Pasado el plazo de 10 días se desactiva
        $this->travelTo(now()->addDays(10));
        $this->assertSame('vencida', $m->fresh()->estado());
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertStatus(403)->assertJson(['codigo' => 'SUSCRIPCION_VENCIDA']);
        $this->travelBack();
    }

    public function test_pagar_antes_de_vencer_no_pierde_los_dias_que_quedaban(): void
    {
        $m = $this->registrar();
        $admin = $this->personal(3);
        Sanctum::actingAs($admin);

        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago'])->assertOk(); // vence en 30 días
        $this->travelTo(now()->addDays(20));
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago'])->assertOk();

        // Quedaban 10 días: el nuevo período vence a los 40 días desde el primer pago
        $this->assertTrue($m->fresh()->periodo_vence_at->isSameDay(now()->addDays(40)));
        $this->travelBack();
    }

    public function test_el_equipo_elige_los_dias_y_desde_cuando_cuentan(): void
    {
        $m = $this->registrar();
        Sanctum::actingAs($this->personal(3));

        // 90 días desde hoy, con una nota del pago
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago', 'dias' => 90, 'nota' => 'Transferencia 12/01'])->assertOk()
            ->assertJsonPath('membresia.estado', 'activa')->assertJsonPath('membresia.dias_periodo', 90);
        $m = $m->fresh();
        $this->assertTrue($m->periodo_vence_at->isSameDay(now()->addDays(90)));
        $this->assertTrue($m->gracia_hasta_at->isSameDay(now()->addDays(100)));
        $this->assertSame('Pago registrado: 90 días y 10 consultas al mes · Transferencia 12/01', $m->eventos()->first()->detalle);

        // Con días pendientes, el equipo puede pedir que cuenten desde hoy en lugar de sumarse
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago', 'dias' => 15, 'desde' => 'hoy'])->assertOk();
        $this->assertTrue($m->fresh()->periodo_vence_at->isSameDay(now()->addDays(15)));
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago', 'dias' => 15, 'desde' => 'vencimiento'])->assertOk();
        $this->assertTrue($m->fresh()->periodo_vence_at->isSameDay(now()->addDays(30)));

        // Límites
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago', 'dias' => 0])->assertStatus(422);
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago', 'dias' => 731])->assertStatus(422);
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago', 'desde' => 'ayer'])->assertStatus(422);
    }

    public function test_consultas_extra_se_suman_al_periodo_y_no_pasan_al_siguiente(): void
    {
        $this->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class);
        $m = $this->registrar();

        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        }
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertStatus(403)->assertJson(['codigo' => 'LIMITE_ALCANZADO']);

        Sanctum::actingAs($this->personal(1));
        $this->postJson("/api/membresias/{$m->id}/consultas", ['cantidad' => 1, 'motivo' => 'Cierre de mes'])->assertOk()
            ->assertJsonPath('membresia.limite', 11)->assertJsonPath('membresia.consultas_extra', 1)->assertJsonPath('membresia.usadas', 10);
        $this->assertSame('consultas', $m->eventos()->first()->tipo);
        $this->assertSame('+1 consulta en este período · Cierre de mes', $m->eventos()->first()->detalle);

        // El cliente lo ve en el chat y puede consultar una vez más
        $this->postJson('/api/membresia/ruc', ['ruc' => $m->ruc])->assertJson(['restantes' => 1, 'limite' => 11, 'puede_consultar' => true]);
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertStatus(403);

        // Validación
        $this->postJson("/api/membresias/{$m->id}/consultas", ['cantidad' => 0])->assertStatus(422);
        $this->postJson("/api/membresias/{$m->id}/consultas", ['cantidad' => 51])->assertStatus(422);

        // Al activar un período nuevo, las extra se reinician
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago'])->assertOk()->assertJsonPath('membresia.limite', 10);

        // Sin período vigente no se agregan
        $this->travelTo(now()->addDays(45));
        $this->postJson("/api/membresias/{$m->id}/consultas", ['cantidad' => 2])->assertStatus(422);
        $this->travelBack();
    }

    public function test_desactivar_y_reactivar(): void
    {
        $m = $this->registrar();
        Sanctum::actingAs($this->personal(1));

        $this->postJson("/api/membresias/{$m->id}/desactivar", ['motivo' => 'Pidió pausar'])->assertOk()
            ->assertJsonPath('membresia.estado', 'desactivada')->assertJsonPath('membresia.puede_reactivar', true);
        $this->postJson("/api/membresias/{$m->id}/desactivar")->assertStatus(409);

        // Desactivada: no puede consultar aunque tenga días
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertStatus(403)->assertJson(['codigo' => 'SUSCRIPCION_DESACTIVADA']);

        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'reactivar'])->assertOk()->assertJsonPath('membresia.estado', 'prueba');
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();

        // Reactivar sin pago solo mientras tenga días
        $this->postJson("/api/membresias/{$m->id}/desactivar")->assertOk();
        $this->travelTo(now()->addDays(31));
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'reactivar'])->assertStatus(422);
        $this->travelBack();

        $this->assertSame(['desactivacion', 'reactivacion', 'desactivacion', 'registro'], $m->eventos()->pluck('tipo')->all());
    }

    // ------------------------------------------------------------------ Intranet y portal

    public function test_solo_el_personal_ve_las_membresias(): void
    {
        $m = $this->registrar();

        $this->getJson('/api/membresias')->assertUnauthorized();
        foreach ([2, 4] as $rol) {
            Sanctum::actingAs($this->personal($rol));
            $this->getJson('/api/membresias')->assertForbidden();
            $this->postJson("/api/membresias/{$m->id}/desactivar")->assertForbidden();
        }

        Sanctum::actingAs($this->personal(1));
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        $this->getJson('/api/membresias')->assertOk()
            ->assertJsonPath('resumen.total', 1)->assertJsonPath('resumen.prueba', 1)
            ->assertJsonPath('membresias.0.usadas', 1)->assertJsonPath('membresias.0.estado', 'prueba');
        $this->getJson("/api/membresias/{$m->id}")->assertOk()
            ->assertJsonPath('eventos.0.tipo', 'registro')->assertJsonPath('consultas.0.numero', 'CTC-' . ConsultaTributaria::first()->id);
    }

    public function test_el_miembro_ve_su_membresia_y_solo_sus_consultas(): void
    {
        $a = $this->registrar();
        $b = $this->registrar(['ruc' => '1790012345001', 'correo' => 'otro@x.com', 'telefono' => '0988888888']);
        $this->postJson('/api/membresia/consulta', $this->consulta('0992345678001'))->assertCreated();
        $this->postJson('/api/membresia/consulta', $this->consulta('1790012345001'))->assertCreated();
        $this->postJson('/api/membresia/consulta', $this->consulta('1790012345001'))->assertCreated();

        Sanctum::actingAs(Usuario::find($a->usuario_id));
        $r = $this->getJson('/api/miembro/membresia')->assertOk();
        $r->assertJsonPath('membresia.ruc', '0992345678001')->assertJsonPath('membresia.estado', 'prueba')
            ->assertJsonPath('membresia.usadas', 1)->assertJsonPath('membresia.restantes', 9);
        $this->assertCount(1, $r->json('consultas'));
        // Sus datos de contacto, para renovar sin volver a escribirlos
        $this->assertSame($a->correo, $r->json('membresia.contacto.correo'));
        $this->assertSame($a->telefono, $r->json('membresia.contacto.telefono'));

        // No puede descargar el informe de otra empresa
        $ajena = ConsultaTributaria::where('membresia_id', $b->id)->first();
        $this->getJson("/api/miembro/consultas/{$ajena->id}/documento")->assertNotFound();

        // El mismo Portal Cliente: sus consultas y el informe, y nada de otra empresa
        $lista = $this->getJson('/api/mis-consultas')->assertOk()->json();
        $this->assertCount(1, $lista);
        $this->getJson('/api/mi-membresia')->assertOk()->assertJsonPath('membresia.ruc', '0992345678001');
        $this->getJson("/api/mis-consultas/{$ajena->id}/documento")->assertNotFound();

        // El personal no usa el portal
        Sanctum::actingAs($this->personal(1));
        $this->getJson('/api/miembro/membresia')->assertForbidden();
        $this->getJson('/api/mis-consultas')->assertForbidden();
    }

    public function test_un_cliente_con_membresia_ve_sus_consultas_en_el_portal(): void
    {
        $c = Usuario::create(['rol_id' => 2, 'nombre' => 'Luis', 'apellido' => 'Mora', 'correo' => 'luis@andina.com', 'password_hash' => 'x', 'activo' => true]);
        // La vincula el equipo: el registro público nunca entra a la cuenta de un cliente (ver AccesoCorreoTest)
        $this->registrar()->update(['usuario_id' => $c->id]);
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();

        Sanctum::actingAs($c);
        $this->assertCount(1, $this->getJson('/api/mis-consultas')->assertOk()->json());
        $this->getJson('/api/mi-membresia')->assertOk()->assertJsonPath('membresia.estado', 'prueba');
    }

    public function test_tema_otros_relacionados(): void
    {
        $this->registrar();
        $this->postJson('/api/membresia/consulta', $this->consulta('0992345678001', ['tipo' => 'otros']))->assertCreated();
        $this->assertSame('otros', ConsultaTributaria::first()->tipo);
        $this->postJson('/api/membresia/consulta', $this->consulta('0992345678001', ['tipo' => 'ambas']))->assertStatus(422);
    }

    // ------------------------------------------------------------------ Añadir desde la intranet

    private function clientes(): void
    {
        Schema::create('clientes', function (Blueprint $t) {
            $t->id();
            $t->string('tipo_persona')->nullable();
            $t->string('razon_social_nombres');
            $t->string('identificacion', 13)->unique();
            $t->timestamps();
            $t->softDeletes();
        });
    }

    private function nueva(array $cambios = []): array
    {
        return array_merge([
            'ruc' => '1790012345001', 'empresa' => 'Importadora Pacífico', 'nombre' => 'Carlos Zambrano', 'perfil' => 'Contador',
            'correo' => 'carlos@pacifico.ec', 'telefono' => '0987654321', 'ciudad' => 'Quito', 'origen' => 'pago', 'dias' => 90,
        ], $cambios);
    }

    public function test_el_equipo_anade_una_membresia_y_crea_el_usuario(): void
    {
        Sanctum::actingAs($this->personal(1));
        $r = $this->postJson('/api/membresias', $this->nueva(['nota' => 'Factura 001-001-000123']))->assertCreated();
        $r->assertJson(['cuenta' => 'creada_por_equipo'])->assertJsonPath('membresia.estado', 'activa')->assertJsonPath('membresia.acceso', 'miembro');

        $m = Membresia::first();
        $this->assertTrue($m->periodo_vence_at->isSameDay(now()->addDays(90)));
        $this->assertTrue($m->gracia_hasta_at->isSameDay(now()->addDays(100)));
        $this->assertSame(4, (int) $m->usuario->rol_id);
        $this->assertStringContainsString('90 días pagados', $m->eventos()->first()->detalle);
        Mail::assertSent(MembresiaRegistroMail::class, fn ($mail) => $mail->hasTo('carlos@pacifico.ec') && $mail->cuenta === 'creada_por_equipo');

        // Prueba sin costo y sin correo al cliente
        $this->postJson('/api/membresias', $this->nueva(['ruc' => '0992345678001', 'correo' => 'ana@x.ec', 'telefono' => '0981112233', 'origen' => 'prueba', 'dias' => 15, 'avisar' => false]))
            ->assertCreated()->assertJsonPath('membresia.estado', 'prueba');
        $this->assertNull(Membresia::where('ruc', '0992345678001')->first()->gracia_hasta_at);
        Mail::assertNotSent(MembresiaRegistroMail::class, fn ($mail) => $mail->hasTo('ana@x.ec'));

        // Mismo RUC, correo de personal, datos incompletos
        $this->postJson('/api/membresias', $this->nueva(['correo' => 'otro@x.ec', 'telefono' => '0980000009']))->assertStatus(409);
        $this->postJson('/api/membresias', $this->nueva(['ruc' => '0190987654001', 'correo' => 'rol1@mhorizon.com.ec', 'telefono' => '0980000009']))->assertStatus(409);
        $this->postJson('/api/membresias', $this->nueva(['dias' => 0]))->assertStatus(422)->assertJsonValidationErrors(['dias']);
    }

    public function test_el_equipo_anade_la_membresia_a_un_cliente_que_ya_tenemos(): void
    {
        $this->clientes();
        \DB::table('clientes')->insert(['id' => 7, 'razon_social_nombres' => 'Agrícola El Rosal S.A.', 'identificacion' => '0190987654001']);
        $cliente = Usuario::create(['rol_id' => 2, 'cliente_id' => 7, 'nombre' => 'Jorge', 'apellido' => 'Mendieta', 'correo' => 'jorge@elrosal.ec', 'password_hash' => 'x', 'activo' => true]);
        $this->personal(3);
        Sanctum::actingAs($this->personal(1));

        // Se busca por empresa, RUC, nombre o correo; el personal no aparece
        $this->getJson('/api/membresias/usuarios?buscar=rosal')->assertOk()
            ->assertJsonPath('0.id', $cliente->id)->assertJsonPath('0.tipo', 'cliente')->assertJsonPath('0.ruc', '0190987654001');
        $this->assertCount(0, $this->getJson('/api/membresias/usuarios?buscar=mhorizon')->json());

        $this->postJson('/api/membresias', $this->nueva(['usuario_id' => $cliente->id, 'ruc' => '0190987654001', 'empresa' => 'Agrícola El Rosal S.A.', 'correo' => null]))
            ->assertCreated()->assertJson(['cuenta' => 'cliente'])->assertJsonPath('membresia.acceso', 'cliente');
        $m = Membresia::first();
        $this->assertSame($cliente->id, $m->usuario_id);
        $this->assertSame('jorge@elrosal.ec', $m->correo);
        $this->assertSame('x', $cliente->fresh()->password_hash);

        // Ya no aparece para añadir de nuevo, y no se puede elegir a alguien del equipo
        $this->assertCount(0, $this->getJson('/api/membresias/usuarios?buscar=rosal')->json());
        $this->postJson('/api/membresias', $this->nueva(['usuario_id' => Usuario::where('rol_id', 3)->first()->id, 'ruc' => '0992345678001', 'telefono' => '0981112233']))
            ->assertStatus(422);

        // Solo el personal
        Sanctum::actingAs($cliente);
        $this->postJson('/api/membresias', $this->nueva())->assertForbidden();
    }

    // ------------------------------------------------------------------ Seguimiento (pedir información)

    public function test_completar_informacion_usa_las_consultas_de_la_membresia(): void
    {
        $m = $this->registrar();
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        $original = ConsultaTributaria::first();
        $original->update(['estado' => 'esperando_info', 'solicitud_informacion' => '¿Cuál es el monto?']);

        $url = "/api/consulta-tributaria/seguimiento/{$original->token}";
        $this->getJson($url)->assertOk()->assertJson(['cupos' => 9, 'limite' => 10]);
        $this->postJson("$url/completar", ['informacion' => 'El monto es de USD 15.000 en marzo.'])->assertCreated()->assertJson(['cupos' => 8]);

        $nueva = ConsultaTributaria::where('consulta_origen_id', $original->id)->first();
        $this->assertSame($m->id, (int) $nueva->membresia_id);
        $this->assertSame(8, $m->fresh()->restantes());
    }

    public function test_completar_informacion_no_pasa_si_la_membresia_esta_desactivada(): void
    {
        $m = $this->registrar();
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        $original = ConsultaTributaria::first();
        $original->update(['estado' => 'esperando_info']);
        $m->desactivar();

        $this->postJson("/api/consulta-tributaria/seguimiento/{$original->token}/completar", ['informacion' => 'El monto es de USD 15.000.'])
            ->assertStatus(403)->assertJson(['codigo' => 'SIN_CONSULTAS']);
    }

    public function test_ruc_valido(): void
    {
        foreach (['0992345678001', '1790012345001', '1712345678001', '0190012345001', '3090012345001'] as $ruc) {
            $this->assertTrue(Membresia::rucValido($ruc), $ruc);
        }
        foreach (['', '123', '0992345678', '0992345678000', '9992345678001', '0972345678001', '099234567800a'] as $ruc) {
            $this->assertFalse(Membresia::rucValido($ruc), $ruc);
        }
    }

    // El registro público usa el validador del Directorio de clientes (el mismo de frontend/src/validarRuc.ts)
    public function test_validador_de_ruc_del_directorio(): void
    {
        // Persona natural (Módulo 10), entidad pública (Módulo 11) y sociedades
        foreach (['1710034065001', '1760013210001', '0992345678001', '1790012345001'] as $ruc) {
            $this->assertTrue(ValidadorRuc::valido($ruc), $ruc);
        }
        // Cédula y entidad pública inventadas, establecimiento 002, provincias 00, 25 y 30, tercer dígito 7, letras y largo
        foreach (['1712345678001', '1760013220001', '0992345678002', '0092345678001', '2592345678001', '3090012345001', '0972345678001', '099234567800a', '0992345678', ''] as $ruc) {
            $this->assertFalse(ValidadorRuc::valido($ruc), $ruc);
        }
    }

    public function test_no_registra_con_un_ruc_que_no_es_valido(): void
    {
        foreach (['1712345678001', '0992345678002'] as $ruc) {
            $this->postJson('/api/membresia/registro', $this->registro(['ruc' => $ruc]))
                ->assertStatus(422)->assertJsonValidationErrors('ruc');
        }
        $this->assertSame(0, Membresia::count());
    }

    // ------------------------------------------------------------------ Sesión iniciada en el sitio

    public function test_al_crear_su_usuario_queda_con_la_sesion_iniciada(): void
    {
        $r = $this->postJson('/api/membresia/registro', $this->registro())->assertCreated();
        $token = $r->json('sesion.token');
        $this->assertNotEmpty($token);
        $this->assertSame(4, (int) $r->json('sesion.usuario.rol_id'));
        $this->assertArrayNotHasKey('password_hash', $r->json('sesion.usuario'));

        // El sitio la reconoce: empresa, portal y membresía (sin pedir el RUC)
        $this->withToken($token)->getJson('/api/sesion')->assertOk()
            ->assertJsonPath('tipo', 'miembro')->assertJsonPath('empresa', 'Comercial Andina S.A.')
            ->assertJsonPath('portal', '/intranetClientes')->assertJsonPath('membresia.ruc', '0992345678001')
            ->assertJsonPath('membresia.estado', 'prueba')->assertJsonPath('membresia.restantes', 10);
    }

    public function test_si_el_correo_ya_tenia_usuario_no_se_abre_sesion(): void
    {
        Usuario::create(['rol_id' => 4, 'nombre' => 'María', 'correo' => 'maria@andina.com', 'password_hash' => 'x', 'activo' => true]);
        $this->postJson('/api/membresia/registro', $this->registro())->assertCreated()
            ->assertJsonPath('cuenta', 'existente')->assertJsonPath('sesion', null);
    }

    public function test_sesion_del_equipo_y_sin_sesion(): void
    {
        $this->getJson('/api/sesion')->assertUnauthorized();

        Sanctum::actingAs($this->personal(1));
        $this->getJson('/api/sesion')->assertOk()
            ->assertJsonPath('tipo', 'equipo')->assertJsonPath('empresa', 'MHORIZON')
            ->assertJsonPath('portal', '/intranet')->assertJsonPath('usuario.nombre', 'Rosa Vera')
            ->assertJsonPath('membresia', null);
    }

    // ------------------------------------------------------------------ Pago manual: el cliente lo solicita

    public function test_renovar_desde_el_portal_avisa_al_equipo_una_sola_vez(): void
    {
        $m = $this->registrar();
        Sanctum::actingAs(Usuario::find($m->usuario_id));

        $this->postJson('/api/mi-membresia/solicitud', ['tipo' => 'nada'])->assertUnprocessable();
        $this->postJson('/api/mi-membresia/solicitud', ['tipo' => 'activacion'])->assertOk()
            ->assertJsonPath('solicitud.tipo', 'activacion')->assertJsonPath('correo', Consultante::ocultarCorreo('maria@andina.com'));
        // Volver a tocar el botón no repite el correo
        $this->postJson('/api/mi-membresia/solicitud', ['tipo' => 'activacion'])->assertOk();
        // El aviso le llega a Milton Montecé, con copia al equipo
        Mail::assertSent(MembresiaSolicitudMail::class, 2);
        Mail::assertSent(MembresiaSolicitudMail::class, fn ($mail) => $mail->hasTo('miltonmontece@mhorizon.com.ec') && $mail->tipo === 'activacion');
        Mail::assertSent(MembresiaSolicitudMail::class, fn ($mail) => $mail->hasTo('consultores@mhorizon.com.ec') && $mail->tipo === 'activacion');
        $this->getJson('/api/mi-membresia')->assertOk()->assertJsonPath('membresia.solicitud.tipo', 'activacion');

        // La intranet la muestra y, al registrar el pago, la solicitud queda atendida
        Sanctum::actingAs($this->personal(3));
        $this->getJson('/api/membresias')->assertOk()->assertJsonPath('membresias.0.solicitud.tipo', 'activacion');
        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago', 'dias' => 30])->assertOk();
        $this->assertNull($m->fresh()->solicitud_tipo);
        $this->assertSame('solicitud', $m->eventos()->where('tipo', 'solicitud')->first()->tipo);
    }

    public function test_al_registrar_el_pago_se_le_avisa_al_cliente(): void
    {
        $m = $this->registrar();
        Sanctum::actingAs($this->personal(3));
        $activar = fn (array $datos = []) => $this->postJson("/api/membresias/{$m->id}/activar", $datos + ['modo' => 'pago', 'dias' => 30])->assertOk();

        // Primer pago después de la prueba, y luego una renovación
        $activar()->assertJsonPath('correo_enviado', true);
        Mail::assertSent(MembresiaActivadaMail::class, fn ($mail) => $mail->hasTo('maria@andina.com') && !$mail->renovacion && $mail->hasSubject('Su Membresía MHORIZON está activa'));
        $activar()->assertJsonPath('correo_enviado', true);
        Mail::assertSent(MembresiaActivadaMail::class, fn ($mail) => $mail->renovacion && $mail->hasSubject('Su Membresía MHORIZON ha sido renovada'));

        // Sin aviso si el equipo lo desmarca, ni al reactivar una membresía apagada a mano
        $activar(['avisar' => false])->assertJsonPath('correo_enviado', null);
        $m->fresh()->desactivar();
        $activar(['modo' => 'reactivar'])->assertJsonPath('correo_enviado', null);
        Mail::assertSent(MembresiaActivadaMail::class, 2);
    }

    public function test_si_el_correo_falla_la_membresia_queda_activa(): void
    {
        $m = $this->registrar();
        Sanctum::actingAs($this->personal(3));
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('sin conexión'));

        $this->postJson("/api/membresias/{$m->id}/activar", ['modo' => 'pago'])->assertOk()
            ->assertJsonPath('correo_enviado', false)->assertJsonPath('membresia.estado', 'activa');
    }

    public function test_desde_el_chat_se_pide_con_el_ruc(): void
    {
        $m = $this->registrar();
        $this->postJson('/api/membresia/solicitud', ['ruc' => '1790012345001', 'tipo' => 'renovacion'])->assertNotFound();
        $this->postJson('/api/membresia/solicitud', ['ruc' => '0992345678001', 'tipo' => 'consultas'])->assertOk()
            ->assertJsonPath('solicitud.tipo', 'consultas');
        Mail::assertSent(MembresiaSolicitudMail::class, fn ($mail) => $mail->desde === 'el chat de consulta tributaria');
        $this->postJson('/api/membresia/ruc', ['ruc' => '0992345678001'])->assertJsonPath('solicitud.tipo', 'consultas');

        // Con las consultas agregadas, se atiende
        $m = $m->fresh();
        $m->agregarConsultas(5);
        $this->assertNull($m->fresh()->solicitud_tipo);

        // Una membresía desactivada no se pide por aquí
        $m->desactivar();
        $this->postJson('/api/membresia/solicitud', ['ruc' => '0992345678001', 'tipo' => 'renovacion'])->assertStatus(409);
    }

    public function test_con_la_membresia_vencida_sigue_entrando_al_portal(): void
    {
        $m = $this->registrar();
        $this->postJson('/api/membresia/consulta', $this->consulta())->assertCreated();
        $this->travel(45)->days();

        Sanctum::actingAs(Usuario::find($m->usuario_id));
        $this->getJson('/api/mi-membresia')->assertOk()->assertJsonPath('membresia.estado', 'vencida')
            ->assertJsonPath('membresia.puede_consultar', false);
        $this->assertCount(1, $this->getJson('/api/mis-consultas')->assertOk()->json());
        $this->getJson('/api/sesion')->assertOk()->assertJsonPath('membresia.estado', 'vencida');
    }

    // ------------------------------------------------------------------ Perfil tributario (chat, una sola vez)

    private function perfil(array $cambios = []): array
    {
        return array_merge([
            'ruc'                 => '0992345678001',
            'actividad_economica' => 'Venta de repuestos automotrices',
            'tipo_contribuyente'  => 'Sociedad nacional',
            'regimen_tributario'  => 'Régimen general',
            'condiciones'         => ['Realiza importaciones', 'Agente de retención designado por el SRI'],
        ], $cambios);
    }

    public function test_el_perfil_tributario_se_pide_completo_la_primera_vez(): void
    {
        $m = $this->registrar();
        $this->postJson('/api/membresia/ruc', ['ruc' => $m->ruc])->assertJsonPath('datos_completos', false);

        // Sin tipo de contribuyente ni régimen no está completo
        $this->postJson('/api/membresia/datos', $this->perfil(['tipo_contribuyente' => '', 'regimen_tributario' => '']))
            ->assertUnprocessable()->assertJsonValidationErrors(['tipo_contribuyente', 'regimen_tributario']);
        // Solo opciones de la lista
        $this->postJson('/api/membresia/datos', $this->perfil(['regimen_tributario' => 'RISE', 'condiciones' => ['Exento']]))
            ->assertUnprocessable()->assertJsonValidationErrors(['regimen_tributario', 'condiciones.0']);

        $this->postJson('/api/membresia/datos', $this->perfil())->assertOk()->assertJsonPath('datos_completos', true);
        $m->refresh();
        $this->assertSame('Sociedad nacional', $m->tipo_contribuyente);
        // Se guardan en el orden de la lista, no en el que se marcaron
        $this->assertSame(['Agente de retención designado por el SRI', 'Realiza importaciones'], $m->condiciones);
    }

    public function test_otros_pide_especificar_y_se_guarda_con_el_texto(): void
    {
        $m = $this->registrar();
        $this->postJson('/api/membresia/datos', $this->perfil(['tipo_contribuyente' => 'Otros', 'regimen_tributario' => 'Otros regímenes especiales']))
            ->assertUnprocessable()->assertJsonValidationErrors(['tipo_contribuyente_otro', 'regimen_otro']);

        $this->postJson('/api/membresia/datos', $this->perfil([
            'tipo_contribuyente' => 'Otros', 'tipo_contribuyente_otro' => 'Cooperativa de ahorro y crédito',
            'regimen_tributario' => 'Otros regímenes especiales', 'regimen_otro' => 'Régimen de zonas especiales',
            'condiciones' => [],
        ]))->assertOk();
        $m->refresh();
        $this->assertSame('Otros: Cooperativa de ahorro y crédito', $m->tipo_contribuyente);
        $this->assertSame('Otros regímenes especiales: Régimen de zonas especiales', $m->regimen_tributario);
        $this->assertNull($m->condiciones);
    }

    public function test_al_actualizar_lo_que_queda_en_blanco_no_cambia(): void
    {
        $m = $this->registrar();
        $this->postJson('/api/membresia/datos', $this->perfil())->assertOk();
        // Sin condiciones en el envío: se conservan
        $this->postJson('/api/membresia/datos', ['ruc' => $m->ruc, 'regimen_tributario' => 'RIMPE – Emprendedor'])->assertOk();
        $m->refresh();
        $this->assertSame('RIMPE – Emprendedor', $m->regimen_tributario);
        $this->assertSame('Venta de repuestos automotrices', $m->actividad_economica);
        $this->assertCount(2, $m->condiciones);
    }

    public function test_la_consulta_lleva_el_perfil_y_la_sesion_lo_muestra(): void
    {
        $r = $this->postJson('/api/membresia/registro', $this->registro())->assertCreated();
        $this->postJson('/api/membresia/datos', $this->perfil(['info_adicional' => 'Tenemos dos sucursales.']))->assertOk();
        // Sin tema: el chat ya no lo pide
        $datos = $this->consulta();
        unset($datos['tipo']);
        $this->postJson('/api/membresia/consulta', $datos)->assertCreated();

        $this->assertSame('tributaria_contable', ConsultaTributaria::firstOrFail()->tipo);
        $texto = ConsultaTributaria::firstOrFail()->consulta;
        $this->assertStringContainsString("Perfil de la empresa:\nActividad económica: Venta de repuestos automotrices", $texto);
        $this->assertStringContainsString('Tipo de contribuyente: Sociedad nacional', $texto);
        $this->assertStringNotContainsString('Ingresos anuales', $texto);
        $this->assertStringContainsString('Condiciones: Agente de retención designado por el SRI, Realiza importaciones', $texto);
        $this->assertStringContainsString('Información adicional: Tenemos dos sucursales.', $texto);

        // El perfil solo se ve con la sesión iniciada (la verificación por RUC no lo devuelve)
        $this->postJson('/api/membresia/ruc', ['ruc' => '0992345678001'])->assertJsonMissingPath('perfil');
        $this->withToken($r->json('sesion.token'))->getJson('/api/sesion')->assertOk()
            ->assertJsonPath('membresia.perfil.regimen_tributario', 'Régimen general')
            ->assertJsonPath('membresia.perfil.condiciones.1', 'Realiza importaciones');
    }

    // ------------------------------------------------------------------ Ajustes de cuenta del Portal Cliente

    public function test_el_miembro_cambia_su_correo_y_su_contrasena_confirmando_la_actual(): void
    {
        $r = $this->postJson('/api/membresia/registro', $this->registro())->assertCreated();
        $token = $r->json('sesion.token');

        // Sin la contraseña actual correcta no cambia nada
        $this->withToken($token)->putJson('/api/mi-cuenta', ['password_actual' => 'otra', 'correo' => 'nuevo@andina.com'])
            ->assertUnprocessable()->assertJsonValidationErrors(['password_actual']);
        // Las contraseñas nuevas deben coincidir
        $this->withToken($token)->putJson('/api/mi-cuenta', ['password_actual' => 'Andina2026', 'password' => 'Nueva2026x', 'password_confirmation' => 'otra'])
            ->assertUnprocessable()->assertJsonValidationErrors(['password']);
        // Solo correo y contraseña: lo demás se ignora
        $this->withToken($token)->putJson('/api/mi-cuenta', [
            'password_actual' => 'Andina2026', 'correo' => ' Nuevo@Andina.com ', 'password' => 'Nueva2026x', 'password_confirmation' => 'Nueva2026x',
            'rol_id' => 3, 'nombre' => 'Otro',
        ])->assertOk()->assertJsonPath('usuario.correo', 'nuevo@andina.com');

        $m = Membresia::firstOrFail();
        $this->assertSame('nuevo@andina.com', $m->correo);
        $u = \App\Models\Usuario::findOrFail($m->usuario_id);
        $this->assertSame(4, (int) $u->rol_id);
        $this->assertNotSame('Otro', $u->nombre);

        // La contraseña nueva reemplaza a la anterior (el login de prueba necesita tablas de MySQL que aquí no están)
        $this->assertSame('nuevo@andina.com', $u->correo);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('Nueva2026x', $u->password_hash));
        $this->assertFalse(\Illuminate\Support\Facades\Hash::check('Andina2026', $u->password_hash));
    }

    public function test_no_puede_usar_el_correo_de_otra_cuenta(): void
    {
        $this->postJson('/api/membresia/registro', $this->registro(['ruc' => '1790012345001', 'correo' => 'otra@empresa.com', 'telefono' => '098 765 4321']))->assertCreated();
        $token = $this->postJson('/api/membresia/registro', $this->registro())->assertCreated()->json('sesion.token');

        $this->withToken($token)->putJson('/api/mi-cuenta', ['password_actual' => 'Andina2026', 'correo' => 'otra@empresa.com'])
            ->assertUnprocessable()->assertJsonValidationErrors(['correo']);
        // Sin nada nuevo
        $this->withToken($token)->putJson('/api/mi-cuenta', ['password_actual' => 'Andina2026', 'correo' => 'maria@andina.com'])
            ->assertUnprocessable();
        // Un colaborador no usa esta ruta
        \Laravel\Sanctum\Sanctum::actingAs(\App\Models\Usuario::create(['rol_id' => 1, 'nombre' => 'C', 'apellido' => 'A', 'correo' => 'c@mhorizon.com', 'password_hash' => 'x', 'activo' => true]));
        $this->putJson('/api/mi-cuenta', ['password_actual' => 'x', 'correo' => 'z@z.com'])->assertForbidden();
    }
}
