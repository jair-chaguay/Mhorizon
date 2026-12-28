<?php

namespace Tests\Feature;

use App\Models\BibliotecaSubcarpeta;
use App\Models\Documento;
use App\Models\Usuario;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Biblioteca de los clientes: el personal ve y borra; cada cliente ve solo la suya
class BibliotecaAccesoTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->artisan('migrate:fresh', ['--path' => ['database/migrations/2026_03_20_230947_create_personal_access_tokens_table.php']]);

        // Tablas mínimas (sus migraciones usan SQL propio de MySQL)
        Schema::create('usuarios', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('rol_id');
            $t->unsignedBigInteger('cliente_id')->nullable();
            $t->string('nombre')->nullable();
            $t->string('apellido')->nullable();
            $t->string('correo');
            $t->string('password_hash');
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('clientes', function (Blueprint $t) {
            $t->id();
            $t->string('razon_social_nombres');
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('biblioteca_subcarpetas', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('cliente_id')->nullable();
            $t->unsignedBigInteger('parent_id')->nullable();
            $t->string('nombre');
            $t->unsignedBigInteger('creado_por_id');
            $t->timestamps();
        });
        Schema::create('documentos', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('subcarpeta_id');
            $t->unsignedBigInteger('subido_por_id');
            $t->unsignedBigInteger('modificado_por_id')->nullable();
            $t->string('nombre_archivo');
            $t->string('tipo');
            $t->string('url_archivo');
            $t->text('observacion_cliente')->nullable();
            $t->timestamps();
        });

        Storage::fake('public');
        DB::table('clientes')->insert([['id' => 1, 'razon_social_nombres' => 'Uno S.A.'], ['id' => 2, 'razon_social_nombres' => 'Dos S.A.']]);
    }

    private function entra(int $rol, ?int $cliente = null): Usuario
    {
        $u = new Usuario(['rol_id' => $rol, 'cliente_id' => $cliente, 'nombre' => 'Ana', 'apellido' => 'Paz', 'correo' => uniqid() . '@prueba.ec', 'password_hash' => 'x']);
        $u->save();
        Sanctum::actingAs($u);

        return $u;
    }

    private function documento(int $cliente): Documento
    {
        $carpeta = BibliotecaSubcarpeta::create(['cliente_id' => $cliente, 'nombre' => '2026', 'creado_por_id' => 1]);
        Storage::disk('public')->put("biblioteca/carpeta_{$carpeta->id}/iva.pdf", 'pdf');

        return Documento::create(['subcarpeta_id' => $carpeta->id, 'subido_por_id' => 1, 'nombre_archivo' => 'iva.pdf', 'tipo' => 'pdf', 'url_archivo' => "biblioteca/carpeta_{$carpeta->id}/iva.pdf"]);
    }

    public function test_sin_sesion_no_se_ve_ni_se_borra(): void
    {
        $d = $this->documento(1);
        $this->getJson('/api/biblioteca/arbol/1')->assertUnauthorized();
        $this->deleteJson("/api/deleteDocumento/{$d->id}")->assertUnauthorized();
        $this->assertModelExists($d);
        Storage::disk('public')->assertExists($d->url_archivo);
    }

    public function test_el_personal_ve_y_borra_en_cualquier_cliente(): void
    {
        foreach ([1, 3] as $rol) {
            $d = $this->documento(2);
            $this->entra($rol);
            $this->getJson('/api/biblioteca/arbol/2')->assertOk()->assertJsonPath('cliente', 'Dos S.A.')
                ->assertJsonPath('biblioteca.0.documentos.0.nombre_archivo', 'iva.pdf');
            $this->deleteJson("/api/deleteDocumento/{$d->id}")->assertOk();
            $this->assertModelMissing($d);
            Storage::disk('public')->assertMissing($d->url_archivo);
            BibliotecaSubcarpeta::query()->delete();
        }
    }

    public function test_un_cliente_ve_solo_su_biblioteca_y_no_borra(): void
    {
        $d = $this->documento(1);
        $this->entra(2, 1);
        $this->getJson('/api/biblioteca/arbol/1')->assertOk()->assertJsonPath('biblioteca.0.documentos.0.id', $d->id);
        $this->getJson('/api/biblioteca/arbol/2')->assertForbidden();
        $this->deleteJson("/api/deleteDocumento/{$d->id}")->assertForbidden();
        $this->assertModelExists($d);
    }

    public function test_un_miembro_sin_empresa_no_ve_bibliotecas(): void
    {
        $this->documento(1);
        $this->entra(4);
        $this->getJson('/api/biblioteca/arbol/1')->assertForbidden();
        $this->getJson('/api/biblioteca/arbol/0')->assertStatus(404);
    }
}
