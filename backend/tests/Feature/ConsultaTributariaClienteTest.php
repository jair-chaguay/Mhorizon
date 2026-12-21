<?php

namespace Tests\Feature;

use App\Models\Consultante;
use App\Models\ConsultaTributaria;
use App\Models\Usuario;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Portal del cliente: cada empresa ve solo sus consultas, con el informe y quién la resolvió
class ConsultaTributariaClienteTest extends TestCase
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
        ]]);

        // Tablas mínimas de usuarios y clientes (sus migraciones usan SQL propio de MySQL)
        Schema::create('clientes', function (Blueprint $t) {
            $t->id();
            $t->string('razon_social_nombres')->nullable();
            $t->string('representante_correo')->nullable();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('representantes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('cliente_id');
            $t->string('nombre')->nullable();
            $t->string('correo')->nullable();
            $t->string('cargo')->nullable();
            $t->string('telefono')->nullable();
            $t->timestamps();
        });
        Schema::create('usuarios', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('rol_id');
            $t->unsignedBigInteger('cliente_id')->nullable();
            $t->string('nombre')->nullable();
            $t->string('apellido')->nullable();
            $t->string('correo');
            $t->string('correo_personal')->nullable();
            $t->string('password_hash')->nullable();
            $t->string('cargo')->nullable();
            $t->boolean('activo')->default(true);
            $t->timestamp('ultimo_acceso')->nullable();
            $t->timestamps();
            $t->softDeletes();
        });

        \DB::table('clientes')->insert([
            ['id' => 1, 'razon_social_nombres' => 'Comercial Andina', 'representante_correo' => 'Gerente@Andina.com'],
            ['id' => 2, 'razon_social_nombres' => 'Otra S.A.', 'representante_correo' => 'otra@otra.com'],
        ]);
        \DB::table('representantes')->insert(['cliente_id' => 1, 'nombre' => 'Rep', 'correo' => 'rep@andina.com']);
    }

    private function usuario(int $rol, ?int $cliente, string $correo, array $extra = []): Usuario
    {
        return Usuario::create(array_merge([
            'rol_id' => $rol, 'cliente_id' => $cliente, 'nombre' => 'N', 'apellido' => 'A',
            'correo' => $correo, 'password_hash' => 'x', 'activo' => true,
        ], $extra));
    }

    private function consulta(string $correo, array $extra = []): ConsultaTributaria
    {
        $c = Consultante::firstOrCreate(['correo' => $correo], [
            'nombres' => 'Persona ' . $correo, 'telefono' => (string) random_int(990000000, 999999999),
            'cargo' => 'Contador', 'empresa' => 'X',
        ]);
        return ConsultaTributaria::create(array_merge([
            'consultante_id' => $c->id, 'consulta' => 'Una consulta suficientemente larga para la prueba.', 'tipo' => 'tributaria',
        ], $extra));
    }

    public function test_cada_usuario_ve_solo_sus_propias_consultas(): void
    {
        $yo = $this->usuario(2, 1, 'portal@andina.com', ['correo_personal' => 'Yo@Gmail.com']);
        $this->usuario(2, 1, 'colega@andina.com', ['correo_personal' => 'colega@gmail.com']);
        $this->consulta('portal@andina.com');
        $this->consulta('yo@gmail.com');        // su correo personal, en otra capitalización
        $this->consulta('colega@andina.com');   // otro usuario de la misma empresa
        $this->consulta('colega@gmail.com');    // correo personal de otro usuario
        $this->consulta('gerente@andina.com');  // representante de la empresa
        $this->consulta('rep@andina.com');      // representante adicional
        $this->consulta('otra@otra.com');       // otra empresa

        Sanctum::actingAs($yo);
        $r = $this->getJson('/api/mis-consultas')->assertOk();
        $this->assertEqualsCanonicalizing(
            ['portal@andina.com', 'yo@gmail.com'],
            collect($r->json())->pluck('solicitante.correo')->all()
        );
    }

    public function test_muestra_quien_la_resolvio_solo_si_se_envio_y_nunca_el_texto_de_la_respuesta(): void
    {
        $especialista = $this->usuario(1, null, 'especialista@mhorizon.com', ['nombre' => 'Ana', 'apellido' => 'Torres', 'cargo' => 'Especialista tributaria']);
        $yo = $this->usuario(2, 1, 'portal@andina.com');

        $this->consulta('portal@andina.com', ['estado' => 'por_revisar', 'respuesta' => '<p>Borrador interno</p>', 'enviada_por' => $especialista->id]);
        $this->consulta('portal@andina.com', [
            'estado' => 'enviada', 'respuesta' => '<p>Respuesta final</p>', 'respondida_at' => now(),
            'enviada_por' => $especialista->id, 'documento' => 'consultas-tributarias/2/Informe.pdf',
        ]);

        Sanctum::actingAs($yo);
        $lista = collect($this->getJson('/api/mis-consultas')->assertOk()->json())->keyBy('estado');

        $this->assertArrayNotHasKey('respuesta', $lista['en_revision']);
        $this->assertNull($lista['en_revision']['resuelta_por']);
        $this->assertFalse($lista['en_revision']['tiene_informe']);

        $this->assertArrayNotHasKey('respuesta', $lista['respondida']);
        $this->assertSame('Ana Torres', $lista['respondida']['resuelta_por']['nombre']);
        $this->assertTrue($lista['respondida']['tiene_informe']);
    }

    public function test_descarga_el_informe_solo_de_sus_consultas(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('consultas-tributarias/1/Informe.pdf', '%PDF-1.4 prueba');

        $mia = $this->consulta('portal@andina.com', ['estado' => 'enviada', 'documento' => 'consultas-tributarias/1/Informe.pdf']);
        $ajena = $this->consulta('otra@otra.com', ['estado' => 'enviada', 'documento' => 'consultas-tributarias/1/Informe.pdf']);

        Sanctum::actingAs($this->usuario(2, 1, 'portal@andina.com'));
        $this->get("/api/mis-consultas/{$mia->id}/documento")->assertOk();
        $this->getJson("/api/mis-consultas/{$ajena->id}/documento")->assertNotFound();
    }

    public function test_el_personal_no_usa_el_portal_del_cliente(): void
    {
        Sanctum::actingAs($this->usuario(1, null, 'colaborador@mhorizon.com'));
        $this->getJson('/api/mis-consultas')->assertForbidden();
    }

    public function test_solo_un_administrador_puede_borrar_una_consulta(): void
    {
        Storage::fake('local');
        $consulta = $this->consulta('portal@andina.com');
        Storage::disk('local')->put("consultas-tributarias/{$consulta->id}/caso.pdf", '%PDF-1.4');
        $reestructurada = $this->consulta('portal@andina.com', ['consulta_origen_id' => $consulta->id]);

        // Colaborador (rol 1) y cliente (rol 2): no pueden
        Sanctum::actingAs($this->usuario(1, null, 'colaborador@mhorizon.com'));
        $this->deleteJson("/api/consultas-tributarias/{$consulta->id}")->assertForbidden();
        Sanctum::actingAs($this->usuario(2, 1, 'portal@andina.com'));
        $this->deleteJson("/api/consultas-tributarias/{$consulta->id}")->assertForbidden();
        $this->assertDatabaseHas('consultas_tributarias', ['id' => $consulta->id]);

        // Administrador (rol 3): sí, con sus archivos
        Sanctum::actingAs($this->usuario(3, null, 'admin@mhorizon.com'));
        $this->deleteJson("/api/consultas-tributarias/{$consulta->id}")->assertOk();
        $this->assertDatabaseMissing('consultas_tributarias', ['id' => $consulta->id]);
        Storage::disk('local')->assertMissing("consultas-tributarias/{$consulta->id}/caso.pdf");
        $this->assertNull($reestructurada->fresh()->consulta_origen_id);
        $this->deleteJson('/api/consultas-tributarias/999')->assertNotFound();
    }

    public function test_solo_un_administrador_ve_las_consultorias_de_todo_el_equipo(): void
    {
        Storage::fake('local');
        $ana = $this->usuario(1, null, 'ana@mhorizon.com', ['nombre' => 'Ana', 'apellido' => 'Valarezo', 'cargo' => 'Consultora']);
        $daniel = $this->usuario(1, null, 'daniel@mhorizon.com', ['nombre' => 'Daniel', 'apellido' => 'Pazmiño']);
        $admin = $this->usuario(3, null, 'admin@mhorizon.com', ['nombre' => 'Milton', 'apellido' => 'Montecé']);
        Storage::disk('local')->put('consultas-tributarias/informe.pdf', '%PDF-1.4');
        $deAna = $this->consulta('ana@mhorizon.com', ['usuario_id' => $ana->id, 'estado' => 'enviada', 'enviada_por' => $admin->id, 'respondida_at' => now(), 'documento' => 'consultas-tributarias/informe.pdf']);
        $this->consulta('daniel@mhorizon.com', ['usuario_id' => $daniel->id]);
        $this->consulta('cliente@andina.com'); // de un cliente: no aparece

        // Colaborador y cliente: no pueden
        Sanctum::actingAs($ana);
        $this->getJson('/api/consultorias-equipo')->assertForbidden();
        Sanctum::actingAs($this->usuario(2, 1, 'portal@andina.com'));
        $this->getJson('/api/consultorias-equipo')->assertForbidden();

        Sanctum::actingAs($admin);
        $r = $this->getJson('/api/consultorias-equipo')->assertOk();
        $this->assertCount(2, $r->json('consultas'));
        $c = collect($r->json('consultas'))->firstWhere('id', $deAna->id);
        $this->assertSame('Ana Valarezo', $c['colaborador']['nombre']);
        $this->assertArrayNotHasKey('resuelta_por', $c);
        $this->assertSame('respondida', $c['estado']);
        $this->assertTrue($c['tiene_informe']);
        $this->get("/api/consultorias-equipo/{$deAna->id}/documento")->assertOk();
    }
}
