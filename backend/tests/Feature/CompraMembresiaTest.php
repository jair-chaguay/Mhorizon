<?php

namespace Tests\Feature;

use App\Mail\MembresiaContratarMail;
use App\Mail\MembresiaRegistroMail;
use App\Mail\MembresiaSolicitudMail;
use App\Models\ConsultaTributaria;
use App\Models\Consultante;
use App\Models\Membresia;
use App\Models\SolicitudMembresia;
use App\Models\Usuario;
use App\Services\PrecioMembresia;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Compra directa de la membresía: la solicitud no crea nada hasta que el equipo la acepta en la intranet.
// También la elección de meses, los descuentos y las consultas que se renuevan cada mes cuando se pagan varios.
class CompraMembresiaTest extends TestCase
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

    private function datos(array $cambios = []): array
    {
        return array_merge([
            'ruc' => '0992345678001', 'empresa' => 'Comercial Andina S.A.', 'nombre' => 'María Fernanda López', 'perfil' => 'Gerente',
            'correo' => 'Maria@andina.com', 'telefono' => '099 123 4567', 'ciudad' => 'Guayaquil', 'password' => 'Andina2026', 'acepta' => true, 'meses' => 6,
        ], $cambios);
    }

    private function equipo(int $rol = 3): Usuario
    {
        $u = Usuario::create(['rol_id' => $rol, 'nombre' => 'Rosa', 'apellido' => 'Vera', 'correo' => "rol{$rol}@mhorizon.com.ec", 'password_hash' => 'x', 'activo' => true]);
        Sanctum::actingAs($u);

        return $u;
    }

    private function contratar(array $cambios = []): SolicitudMembresia
    {
        $this->postJson('/api/membresia/contratar', $this->datos($cambios))->assertCreated();

        return SolicitudMembresia::latest('id')->firstOrFail();
    }

    // ------------------------------------------------------------------ Precio

    public function test_precio_por_meses_con_descuento_desde_6_y_en_el_anio(): void
    {
        $this->assertSame([11000, 0, 1650, 12650], $this->montos(1));
        $this->assertSame([55000, 0, 8250, 63250], $this->montos(5));
        $this->assertSame([66000, 3300, 9405, 72105], $this->montos(6));
        $this->assertSame([121000, 6050, 17243, 132193], $this->montos(11));
        $this->assertSame([132000, 13200, 17820, 136620], $this->montos(12));
    }

    private function montos(int $meses): array
    {
        $p = PrecioMembresia::calcular($meses);

        return [$p['subtotal'], $p['descuento'], $p['iva'], $p['total']];
    }

    // ------------------------------------------------------------------ Solicitud desde la web

    public function test_contratar_guarda_la_solicitud_y_avisa_sin_crear_el_usuario(): void
    {
        $r = $this->postJson('/api/membresia/contratar', $this->datos())->assertCreated();
        $r->assertJson(['success' => true, 'correo' => 'maria@andina.com', 'precio' => ['meses' => 6, 'total' => 72105]]);
        $this->assertStringNotContainsString('password', $r->getContent());

        $this->assertSame(0, Usuario::count());
        $this->assertSame(0, Membresia::count());
        $s = SolicitudMembresia::sole();
        $this->assertSame('pendiente', $s->estado);
        $this->assertTrue(Hash::check('Andina2026', $s->password_hash));

        Mail::assertSent(MembresiaContratarMail::class, 3);
        foreach (['miltonmontece@mhorizon.com.ec', 'consultores@mhorizon.com.ec'] as $para) {
            Mail::assertSent(MembresiaContratarMail::class, fn ($c) => $c->hasTo($para) && !$c->paraCliente);
        }
        Mail::assertSent(MembresiaContratarMail::class, fn ($c) => $c->hasTo('maria@andina.com') && $c->paraCliente);
    }

    public function test_contratar_revisa_los_mismos_datos_que_el_registro_y_los_meses(): void
    {
        $this->postJson('/api/membresia/contratar', $this->datos(['meses' => 13]))->assertJsonValidationErrors('meses');
        $this->postJson('/api/membresia/contratar', $this->datos(['meses' => 0]))->assertJsonValidationErrors('meses');
        $this->postJson('/api/membresia/contratar', $this->datos(['ruc' => '123', 'password' => 'corta', 'acepta' => false]))->assertJsonValidationErrors(['ruc', 'password', 'acepta']);
        $this->assertSame(0, SolicitudMembresia::count());
        Mail::assertNothingSent();
    }

    public function test_contratar_no_repite_la_solicitud_ni_acepta_datos_de_otra_membresia(): void
    {
        $this->contratar();
        $this->postJson('/api/membresia/contratar', $this->datos())->assertStatus(409)->assertJson(['codigo' => 'SOLICITUD_PENDIENTE']);

        $registro = $this->datos(['ruc' => '1790011674001', 'correo' => 'otra@empresa.ec', 'telefono' => '0987654321']);
        $this->postJson('/api/membresia/registro', $registro)->assertCreated();
        $this->postJson('/api/membresia/contratar', $registro)->assertStatus(409)->assertJson(['codigo' => 'RUC_REGISTRADO']);

        $this->equipo();
        $this->postJson('/api/membresia/contratar', $this->datos(['ruc' => '0990004196001', 'correo' => 'rol3@mhorizon.com.ec', 'telefono' => '0981112223']))
            ->assertStatus(409)->assertJson(['codigo' => 'CORREO_EN_USO']);
        $this->assertSame(1, SolicitudMembresia::count());
    }

    // ------------------------------------------------------------------ Intranet

    public function test_al_aceptar_se_crea_el_usuario_y_la_membresia_y_se_avisa(): void
    {
        $s = $this->contratar();
        $this->app['auth']->forgetGuards();
        $rosa = $this->equipo();

        $this->getJson('/api/membresias/solicitudes')->assertOk()->assertJsonCount(1)
            ->assertJsonPath('0.empresa', 'Comercial Andina S.A.')->assertJsonPath('0.precio.total', 72105)->assertJsonMissingPath('0.password_hash');

        $this->postJson("/api/membresias/solicitudes/{$s->id}/aceptar", ['nota' => 'Factura 001-001-123'])
            ->assertOk()->assertJson(['correo_enviado' => true, 'membresia' => ['estado' => 'activa', 'origen' => 'pago', 'limite' => 10]]);

        $m = Membresia::sole();
        $dias = (int) $m->periodo_inicia_at->diffInDays($m->periodo_vence_at);
        $this->assertGreaterThanOrEqual(181, $dias);
        $this->assertLessThanOrEqual(184, $dias);
        $this->assertSame(6, $m->ciclos());
        $this->assertStringContainsString('Compra directa por 6 meses · Factura 001-001-123', $m->eventos()->where('tipo', 'pago')->first()->detalle);

        $u = Usuario::where('correo', 'maria@andina.com')->sole();
        $this->assertSame([4, $u->id], [(int) $u->rol_id, $m->usuario_id]);
        $this->assertTrue(Hash::check('Andina2026', $u->password_hash));
        Mail::assertSent(MembresiaRegistroMail::class, fn ($c) => $c->hasTo('maria@andina.com') && $c->paraCliente && $c->cuenta === 'creada');

        $s->refresh();
        $this->assertSame(['aceptada', $m->id, $rosa->id, null], [$s->estado, $s->membresia_id, $s->atendida_por, $s->password_hash]);

        // Dos personas del equipo a la vez: la segunda ve quién la atendió
        $this->postJson("/api/membresias/solicitudes/{$s->id}/aceptar")->assertStatus(409)->assertJson(['message' => 'Esta solicitud ya fue aceptada por Rosa Vera.']);
        $this->getJson('/api/membresias/solicitudes')->assertJsonCount(0);
        $this->assertSame(1, Membresia::count());
    }

    public function test_el_equipo_puede_cambiar_el_plazo_al_aceptar(): void
    {
        $s = $this->contratar(['meses' => 12]);
        $this->equipo();
        $this->postJson("/api/membresias/solicitudes/{$s->id}/aceptar", ['meses' => 1])->assertOk();

        $this->assertSame(1, Membresia::sole()->ciclos());
        $this->assertSame([1, 12650], [$s->fresh()->meses, $s->fresh()->precio['total']]);
    }

    public function test_si_empezo_la_prueba_mientras_esperaba_se_activa_esa_membresia(): void
    {
        $s = $this->contratar();
        $this->postJson('/api/membresia/registro', $this->datos(['password' => 'OtraClave9']))->assertCreated();
        $this->equipo();
        $this->postJson("/api/membresias/solicitudes/{$s->id}/aceptar")->assertOk()->assertJsonPath('membresia.estado', 'activa');

        $this->assertSame(1, Membresia::count());
        // Conserva la contraseña con la que ya ingresa
        $this->assertTrue(Hash::check('OtraClave9', Usuario::where('correo', 'maria@andina.com')->sole()->password_hash));
    }

    public function test_rechazar_no_crea_nada_y_permite_volver_a_solicitar(): void
    {
        $s = $this->contratar();
        $this->equipo();
        $this->postJson("/api/membresias/solicitudes/{$s->id}/rechazar", ['motivo' => 'No respondió'])->assertOk();

        $s->refresh();
        $this->assertSame(['rechazada', 'No respondió', null], [$s->estado, $s->motivo, $s->password_hash]);
        $this->assertSame([0, 1], [Membresia::count(), Usuario::count()]);
        $this->contratar(['meses' => 1]);
    }

    public function test_solo_el_equipo_ve_y_atiende_las_solicitudes(): void
    {
        $s = $this->contratar();
        $this->getJson('/api/membresias/solicitudes')->assertUnauthorized();
        foreach ([2, 4] as $rol) {
            $this->equipo($rol);
            $this->getJson('/api/membresias/solicitudes')->assertForbidden();
            $this->postJson("/api/membresias/solicitudes/{$s->id}/aceptar")->assertForbidden();
        }
        $this->assertSame(0, Membresia::count());
    }

    // ------------------------------------------------------------------ Varios meses

    private function consulto(Membresia $m, int $veces): void
    {
        $c = Consultante::firstOrCreate(['correo' => $m->correo], ['nombres' => $m->nombre, 'empresa' => $m->empresa, 'telefono' => $m->telefono, 'cargo' => $m->perfil]);
        for ($i = 0; $i < $veces; $i++) {
            (new ConsultaTributaria)->forceFill(['consultante_id' => $c->id, 'membresia_id' => $m->id, 'consulta' => 'x', 'estado' => 'enviada'])->save();
        }
    }

    public function test_con_varios_meses_pagados_las_10_consultas_vuelven_cada_mes(): void
    {
        Carbon::setTestNow('2026-12-24 10:00:00');
        $s = $this->contratar(['meses' => 6]);
        $this->equipo();
        $this->postJson("/api/membresias/solicitudes/{$s->id}/aceptar")->assertOk();
        $m = Membresia::sole();

        $this->consulto($m, 10);
        $m->agregarConsultas(2);
        $this->assertSame([12, 10, 2], [$m->limite(), $m->usadas(), $m->restantes()]);
        $this->assertTrue($m->consultasSeRenuevanAt()->equalTo(Carbon::parse('2027-01-23 10:00:00')));

        // Segundo mes: otra vez 10, sin sumar las extra ni lo que no usó
        Carbon::setTestNow('2027-01-23 10:00:01');
        $this->assertSame([10, 0, 10], [$m->limite(), $m->usadas(), $m->restantes()]);
        $this->getJson('/api/membresias')->assertOk()->assertJsonPath('membresias.0.usadas', 0)->assertJsonPath('membresias.0.limite', 10);

        // Último mes y plazo de pago: ya no se renuevan
        Carbon::setTestNow($m->periodo_vence_at->copy()->subDay());
        $this->assertNull($m->consultasSeRenuevanAt());
        $this->consulto($m, 10);
        Carbon::setTestNow($m->periodo_vence_at->copy()->addDays(5));
        $this->assertSame(['por_renovar', 0], [$m->estado(), $m->restantes()]);
        Carbon::setTestNow();
    }

    public function test_las_consultas_agregadas_antes_de_guardar_la_fecha_valen_solo_el_primer_mes(): void
    {
        Carbon::setTestNow('2026-12-24 10:00:00');
        $s = $this->contratar(['meses' => 6]);
        $this->equipo();
        $this->postJson("/api/membresias/solicitudes/{$s->id}/aceptar")->assertOk();
        $m = Membresia::sole();
        $m->forceFill(['consultas_extra' => 3, 'consultas_extra_at' => null])->save();
        $this->assertSame(13, $m->limite());

        Carbon::setTestNow('2027-01-23 10:00:01');
        $this->assertSame(10, $m->fresh()->limite());
        Carbon::setTestNow();
    }

    public function test_la_prueba_y_el_periodo_de_un_mes_siguen_igual(): void
    {
        $this->postJson('/api/membresia/registro', $this->datos())->assertCreated();
        $m = Membresia::sole();
        $this->assertSame([1, null], [$m->ciclos(), $m->consultasSeRenuevanAt()]);

        $m->activarPorPago(null, 30);
        $this->assertSame([1, null], [$m->ciclos(), $m->consultasSeRenuevanAt()]);
        $this->consulto($m, 10);
        Carbon::setTestNow($m->periodo_vence_at->copy()->addDays(3));
        $this->assertSame([10, 0], [$m->usadas(), $m->restantes()]);
        Carbon::setTestNow();
    }

    public function test_desde_el_portal_se_eligen_los_meses_y_llegan_al_equipo(): void
    {
        $this->postJson('/api/membresia/registro', $this->datos())->assertCreated();
        Sanctum::actingAs(Usuario::where('correo', 'maria@andina.com')->sole());

        $this->postJson('/api/mi-membresia/solicitud', ['tipo' => 'activacion', 'meses' => 12])->assertOk()->assertJsonPath('solicitud.meses', 12);
        // Repetir lo mismo no vuelve a avisar; cambiar el plazo, sí
        $this->postJson('/api/mi-membresia/solicitud', ['tipo' => 'activacion', 'meses' => 12])->assertOk();
        Mail::assertSent(MembresiaSolicitudMail::class, 2);
        $this->postJson('/api/mi-membresia/solicitud', ['tipo' => 'activacion', 'meses' => 6])->assertOk()->assertJsonPath('solicitud.meses', 6);
        Mail::assertSent(MembresiaSolicitudMail::class, 4);
        $this->postJson('/api/mi-membresia/solicitud', ['tipo' => 'activacion', 'meses' => 99])->assertJsonValidationErrors('meses');
    }
}
