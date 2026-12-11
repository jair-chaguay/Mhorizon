<?php

namespace Tests\Feature;

use App\Models\Consultante;
use Tests\TestCase;

// Prueba de 5 consultas en 7 días y reconocimiento de la misma persona por correo o celular
class ConsultaTributariaPruebaTest extends TestCase
{
    // Solo las migraciones de consultas: algunas otras del proyecto usan SQL propio de MySQL
    protected function setUp(): void
    {
        parent::setUp();
        $this->artisan('migrate:fresh', ['--path' => [
            'database/migrations/2026_12_03_100000_create_consultas_tributarias_table.php',
            'database/migrations/2026_12_05_100000_add_revision_intranet_a_consultas.php',
            'database/migrations/2026_12_08_100000_prueba_consultas.php',
            'database/migrations/2026_12_10_100000_add_titulo_ciudad_a_consultantes.php',
            'database/migrations/2026_12_11_100000_seguimiento_consultas.php',
        ]]);
    }

    private function datos(array $cambios = []): array
    {
        return array_merge([
            'nombres'             => 'María Fernanda López',
            'titulo'              => 'CPA.',
            'ciudad'              => 'Guayaquil',
            'correo'              => 'maria@empresa.com',
            'telefono'            => '099 123 4567',
            'cargo'               => 'Gerente financiero',
            'empresa'             => 'Comercial Andina S.A.',
            'actividad_economica' => 'Venta al por mayor de alimentos',
            'ingresos'            => 'USD 20.001 a 300.000',
            'tipo'                => 'tributaria',
            'consulta'            => 'Recibimos una notificación del SRI por diferencias en el IVA de 2025, ¿qué hacemos?',
        ], $cambios);
    }

    public function test_correo_nuevo_tiene_5_consultas(): void
    {
        $this->postJson('/api/consulta-tributaria/verificar', ['correo' => 'nuevo@x.com', 'telefono' => '0990000000'])
            ->assertOk()->assertJson(['estado' => 'nuevo', 'restantes' => 5]);
    }

    public function test_primera_consulta_inicia_los_7_dias_de_prueba(): void
    {
        $r = $this->postJson('/api/consulta-tributaria', $this->datos())->assertCreated();
        $r->assertJson(['estado' => 'activa', 'restantes' => 4, 'limite' => 5]);
        $c = Consultante::first();
        $this->assertSame('0991234567', $c->telefono_normalizado);
        $this->assertTrue($c->prueba_vence_at->isSameDay(now()->addDays(7)));
    }

    public function test_faltan_campos(): void
    {
        $this->postJson('/api/consulta-tributaria', $this->datos(['actividad_economica' => '', 'ingresos' => 'otro']))
            ->assertStatus(422)->assertJsonValidationErrors(['actividad_economica', 'ingresos']);
    }

    public function test_mismo_celular_con_otro_correo_no_abre_otra_prueba(): void
    {
        $this->postJson('/api/consulta-tributaria', $this->datos())->assertCreated();

        $this->postJson('/api/consulta-tributaria/verificar', ['correo' => 'otro@gmail.com', 'telefono' => '+593 99 123 4567'])
            ->assertOk()->assertJson(['estado' => 'conflicto', 'correo_registrado' => 'ma•••@empresa.com']);

        $this->postJson('/api/consulta-tributaria', $this->datos(['correo' => 'otro@gmail.com', 'telefono' => '593991234567']))
            ->assertStatus(409)->assertJson(['codigo' => 'DATOS_REGISTRADOS']);
        $this->assertSame(1, Consultante::count());
    }

    public function test_mismo_correo_con_otro_celular_sigue_siendo_la_misma_persona(): void
    {
        $this->postJson('/api/consulta-tributaria', $this->datos())->assertCreated();
        $this->postJson('/api/consulta-tributaria', $this->datos(['telefono' => '0987654321']))
            ->assertCreated()->assertJson(['restantes' => 3]);
        $this->assertSame(1, Consultante::count());
    }

    public function test_al_vencer_los_7_dias_no_puede_consultar(): void
    {
        $this->postJson('/api/consulta-tributaria', $this->datos())->assertCreated();
        $this->travel(8)->days();
        $this->postJson('/api/consulta-tributaria/verificar', ['correo' => 'maria@empresa.com'])
            ->assertJson(['estado' => 'vencida', 'restantes' => 0]);
        $this->postJson('/api/consulta-tributaria', $this->datos())
            ->assertStatus(403)->assertJson(['codigo' => 'PRUEBA_VENCIDA']);
        // Vuelve con otro correo pero el mismo celular: no se le abre otra prueba
        $this->postJson('/api/consulta-tributaria', $this->datos(['correo' => 'nueva@gmail.com']))
            ->assertStatus(409);
    }

    public function test_tope_de_5_consultas(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/consulta-tributaria', $this->datos())->assertCreated();
            $this->travel(1)->minutes(); // throttle de 10 por minuto
        }
        $this->postJson('/api/consulta-tributaria', $this->datos())
            ->assertStatus(403)->assertJson(['codigo' => 'LIMITE_ALCANZADO']);
    }
}
