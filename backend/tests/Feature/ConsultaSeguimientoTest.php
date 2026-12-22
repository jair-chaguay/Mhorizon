<?php

namespace Tests\Feature;

use App\Mail\RespuestaAclaracionMail;
use App\Mail\SolicitudInformacionMail;
use App\Models\Consultante;
use App\Models\ConsultaTributaria;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

// Aclaraciones (sin límite y sin descontar) e información faltante (reestructura y descuenta una consulta)
class ConsultaSeguimientoTest extends TestCase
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
            'database/migrations/2026_12_16_100000_create_membresias_table.php',
        ]]);
        Mail::fake();
    }

    private function consulta(array $cambios = [], int $limite = 5): ConsultaTributaria
    {
        $p = Consultante::create([
            'nombres' => 'María López', 'titulo' => 'CPA.', 'correo' => 'maria@empresa.com', 'telefono' => '0991234567',
            'cargo' => 'Contadora', 'empresa' => 'Andina S.A.', 'ciudad' => 'Guayaquil', 'limite_consultas' => $limite,
            'prueba_inicia_at' => now(), 'prueba_vence_at' => now()->addDays(7),
        ]);
        return $p->consultas()->create(array_merge([
            'consulta' => 'Pago de servicios a una persona natural residente en España.',
            'tipo' => 'tributaria', 'estado' => 'enviada', 'respuesta' => '<p>Respuesta</p>', 'respondida_at' => now(),
        ], $cambios));
    }

    public function test_cada_consulta_recibe_token(): void
    {
        $c = $this->consulta();
        $this->assertSame(48, strlen($c->token));
        $this->assertStringContainsString($c->token, $c->urlSeguimiento());
    }

    public function test_aclaraciones_sin_limite_y_sin_descontar(): void
    {
        // Tampoco vence: la respuesta se envió hace meses
        $c = $this->consulta(['respondida_at' => now()->subMonths(3)]);
        $url = "/api/consulta-tributaria/seguimiento/{$c->token}";

        $this->getJson($url)->assertOk()->assertJson(['estado' => 'respondida'])->assertJsonMissingPath('aclaraciones_restantes');
        foreach (['¿La retención de IVA también es del 100%?', '¿El certificado de residencia debe estar apostillado?', '¿Qué plazo tengo?', '¿Aplica al ICE?'] as $i => $pregunta) {
            $this->postJson("$url/aclaracion", ['pregunta' => $pregunta])->assertCreated()->assertJsonCount($i + 1, 'aclaraciones');
        }

        // Las aclaraciones no son consultas
        $this->assertSame(1, $c->consultante->consultas()->count());
    }

    public function test_sin_aclaraciones_antes_de_responder(): void
    {
        $enRevision = $this->consulta(['estado' => 'por_revisar', 'respondida_at' => null]);
        $this->postJson("/api/consulta-tributaria/seguimiento/{$enRevision->token}/aclaracion", ['pregunta' => '¿Cuándo me responden?'])
            ->assertStatus(409);
    }

    public function test_token_invalido_da_404(): void
    {
        $this->getJson('/api/consulta-tributaria/seguimiento/' . str_repeat('x', 48))->assertNotFound();
        $this->getJson('/api/consulta-tributaria/seguimiento/corto')->assertNotFound();
    }

    public function test_completar_informacion_reestructura_y_descuenta(): void
    {
        $c = $this->consulta(['estado' => 'esperando_info', 'respondida_at' => null, 'solicitud_informacion' => 'Indique el monto.']);
        // La prueba venció: igual puede completar porque se lo pidió MHORIZON
        $c->consultante->update(['prueba_vence_at' => now()->subDay()]);
        $url = "/api/consulta-tributaria/seguimiento/{$c->token}";

        $this->getJson($url)->assertJson(['estado' => 'esperando_info', 'solicitud' => 'Indique el monto.', 'cupos' => 4]);

        $r = $this->postJson("$url/completar", ['informacion' => 'El monto es de USD 12.000 por el año 2026.'])->assertCreated();

        $nueva = ConsultaTributaria::where('consulta_origen_id', $c->id)->firstOrFail();
        $this->assertSame('pendiente', $nueva->estado);
        $this->assertStringContainsString('USD 12.000', $nueva->consulta);
        $this->assertSame('reestructurada', $c->fresh()->estado);
        $this->assertSame(2, $c->consultante->consultas()->count());   // descontó una
        $r->assertJson(['numero' => 'CTC-' . $nueva->id, 'cupos' => 3]);

        // No se puede completar dos veces
        $this->postJson("$url/completar", ['informacion' => 'Otra vez la misma información.'])->assertStatus(409);
        $this->getJson($url)->assertJson(['estado' => 'reestructurada', 'nueva' => ['numero' => 'CTC-' . $nueva->id]]);
    }

    public function test_completar_sin_consultas_disponibles(): void
    {
        $c = $this->consulta(['estado' => 'esperando_info', 'respondida_at' => null], limite: 1);
        $this->postJson("/api/consulta-tributaria/seguimiento/{$c->token}/completar", ['informacion' => 'El monto es de USD 12.000.'])
            ->assertStatus(403)->assertJson(['codigo' => 'SIN_CONSULTAS']);
    }

    public function test_correos_de_solicitud_y_aclaracion(): void
    {
        $c = $this->consulta(['estado' => 'por_revisar', 'respondida_at' => null]);
        $html = (new SolicitudInformacionMail($c, "Estimada María:\n\nNecesitamos el monto."))->render();
        $this->assertStringContainsString($c->urlSeguimiento(), $html);
        $this->assertStringContainsString('Con ella actualizaremos su consulta para entregarle una respuesta completa.', $html);

        $enviada = $c->consultante->consultas()->create([
            'consulta' => 'Consulta ya respondida.', 'estado' => 'enviada', 'respondida_at' => now(),
        ]);
        $a = $enviada->aclaraciones()->create(['pregunta' => '¿Aplica también al IVA?', 'respuesta' => "Estimada María:\n\nSí aplica."]);
        $html = (new RespuestaAclaracionMail($a))->render();
        $this->assertStringContainsString('Sí aplica.', $html);
        $this->assertStringContainsString('¿Aplica también al IVA?', $html);
        $this->assertStringContainsString('SOLICITAR OTRA ACLARACIÓN', mb_strtoupper($html));
    }
}
