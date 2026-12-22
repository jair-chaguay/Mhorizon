<?php

namespace Tests\Feature;

use App\Mail\AlertaObligacionMail;
use App\Mail\AlertaScoreCliente;
use App\Mail\ContactFormMail;
use App\Mail\MembresiaClienteMail;
use App\Mail\MembresiaFinPruebaMail;
use App\Mail\MembresiaRecordatorioPagoMail;
use App\Mail\MembresiaRegistroMail;
use App\Mail\MembresiaSolicitudMail;
use App\Mail\NotificacionContacto;
use App\Mail\NotificacionMembresia;
use App\Mail\NuevoCorreoInformativoMail;
use App\Mail\ObligacionSubidaMail;
use App\Mail\PagoMembresiaMail;
use App\Mail\RespuestaAclaracionMail;
use App\Mail\RespuestaConsultaMail;
use App\Mail\ResultadosCalculadoraMail;
use App\Mail\SendOtpMail;
use App\Mail\SolicitudInformacionMail;
use App\Models\Cliente;
use App\Models\ConsultaAclaracion;
use App\Models\Consultante;
use App\Models\ConsultaTributaria;
use App\Models\CorreoCalculadora;
use App\Models\CorreoInformativo;
use App\Models\Membresia;
use App\Models\MensajeContacto;
use App\Models\ObligacionTributaria;
use App\Models\PagoMembresia;
use App\Models\Usuario;
use App\Services\CorreoMilton;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Tests\TestCase;

// Todos los correos: carta simple con su firma, remitente correcto y textos de "usted". No usa la base de datos.
class CorreosTest extends TestCase
{
    private const MILTON = 'miltonmontece@mhorizon.com.ec';

    protected function setUp(): void
    {
        parent::setUp();
        config(['mail.default' => 'array', 'mail.from.address' => 'principal@mhorizon.com.ec', 'mail.mailers.milton.password' => null]);
    }

    private function consulta(array $cambios = []): ConsultaTributaria
    {
        $c = (new ConsultaTributaria)->forceFill(array_merge([
            'id' => 18, 'token' => str_repeat('a', 48), 'tipo' => 'tributaria', 'membresia_id' => 5, 'estado' => 'enviada', 'created_at' => '2026-12-21 10:00:00',
        ], $cambios));

        return $c->setRelation('consultante', (new Consultante)->forceFill(['nombres' => 'Yofel Mera', 'correo' => 'yofel@empresa.ec', 'limite_consultas' => 10]));
    }

    private function membresia(array $cambios = []): Membresia
    {
        return (new Membresia)->forceFill(array_merge([
            'id' => 5, 'empresa' => 'Andina S.A.', 'ruc' => '0992345678001', 'nombre' => 'María López', 'perfil' => 'Contadora', 'correo' => 'maria@andina.ec',
            'telefono' => '0991234567', 'ciudad' => 'Guayaquil', 'origen' => 'prueba', 'activa' => true, 'limite_consultas' => 10,
            'periodo_inicia_at' => now()->subDays(25), 'periodo_vence_at' => now()->addDays(5),
        ], $cambios));
    }

    private function aclaracion(string $respuesta): RespuestaAclaracionMail
    {
        $a = (new ConsultaAclaracion)->forceFill(['id' => 1, 'consulta_id' => 18, 'pregunta' => '¿Aplica también al IVA?', 'respuesta' => $respuesta]);

        // Sin respondida_at no quedan aclaraciones, así no hace falta la base de datos
        return new RespuestaAclaracionMail($a->setRelation('consulta', $this->consulta()));
    }

    /** @return array<string, Mailable> */
    private function correos(): array
    {
        $pago = (new PagoMembresia)->forceFill([
            'nombre' => 'María López', 'empresa' => 'Andina S.A.', 'correo' => 'maria@andina.ec', 'telefono' => '0991234567', 'ciudad' => 'Guayaquil', 'perfil' => 'Contadora',
            'monto' => 12650, 'monto_base' => 11000, 'iva' => 1650, 'client_transaction_id' => 'MH-1', 'payphone_transaction_id' => '99', 'estado' => 'revisar',
        ]);
        $cliente = (new Cliente)->forceFill(['razon_social_nombres' => 'Andina S.A.', 'identificacion' => '0992345678001']);
        $obligacion = (new ObligacionTributaria)->forceFill([
            'tipo_impuesto' => 'Declaración de IVA mensual', 'fecha_presentacion' => 'Noviembre 2026', 'fecha_vencimiento_exacta' => '2026-12-24',
        ])->setRelation('cliente', $cliente);
        $contacto = ['nombre' => 'Ana', 'apellido' => 'Ruiz', 'correo' => 'ana@x.ec', 'mensaje' => 'Necesito una reunión.'];

        return [
            'respuesta' => new RespuestaConsultaMail($this->consulta(), 'pdf'),
            'info' => new SolicitudInformacionMail($this->consulta(), "Estimado(a) Yofel Mera:\n\nIndique:\n\n- El monto\n- La fecha", 8, 10),
            'aclaracion' => $this->aclaracion('Sí, aplica también al IVA.'),
            'registro' => new MembresiaRegistroMail($this->membresia(), true, 'creada'),
            'registro_equipo_crea' => new MembresiaRegistroMail($this->membresia(['origen' => 'manual']), true, 'creada_por_equipo'),
            'registro_aviso' => new MembresiaRegistroMail($this->membresia(), false, 'creada'),
            'cliente' => new MembresiaClienteMail($this->membresia()),
            'fin_prueba' => new MembresiaFinPruebaMail($this->membresia(['periodo_vence_at' => now()->subDay()])),
            'recordatorio_prueba' => new MembresiaRecordatorioPagoMail($this->membresia()),
            'recordatorio_pago' => new MembresiaRecordatorioPagoMail($this->membresia(['origen' => 'manual', 'gracia_hasta_at' => now()->addDays(15)])),
            'solicitud' => new MembresiaSolicitudMail($this->membresia(), 'renovacion', 'el Portal Cliente'),
            'pago' => new PagoMembresiaMail($pago, true, 'creada'),
            'pago_aviso' => new PagoMembresiaMail($pago, false, 'creada'),
            'solicitud_web' => new NotificacionMembresia([
                'nombre' => 'Ana', 'empresa' => 'Andina S.A.', 'correo' => 'ana@x.ec', 'telefono' => '099', 'ciudad' => 'Quito', 'perfil' => 'Gerente',
            ]),
            'otp' => new SendOtpMail('482913', 'María López'),
            'obligacion_cliente' => new ObligacionSubidaMail($obligacion, 'María López', true),
            'obligacion_equipo' => new ObligacionSubidaMail($obligacion, 'Ana Ruiz'),
            'obligacion_alerta' => new AlertaObligacionMail($obligacion, new Usuario(['nombre' => 'Jefe', 'apellido' => 'Supervisor'])),
            'encuesta' => new AlertaScoreCliente($cliente, 88, [['enunciado' => '¿Cómo califica la atención?', 'valor_seleccionado' => 4, 'puntos_obtenidos' => 16, 'peso_maximo' => 20]], 'Muy bien.'),
            'calculadora' => new ResultadosCalculadoraMail(
                (new CorreoCalculadora)->forceFill(['tipo_contribuyente' => 'Natural', 'regimen' => false]),
                ['base' => 45000, 'causado' => 4800, 'rebaja' => 300, 'creditos' => 500, 'pagar' => 4000]
            ),
            'contacto' => new NotificacionContacto((new MensajeContacto)->forceFill($contacto)),
            'cupo' => new ContactFormMail(['nombre' => 'Ana', 'apellido' => 'Ruiz', 'email' => 'ana@x.ec', 'programa' => 'NIIF', 'mensaje' => null]),
            'boletin' => new NuevoCorreoInformativoMail((new CorreoInformativo)->forceFill(['nombres' => null, 'email' => 'ana@x.ec', 'created_at' => now()])),
        ];
    }

    public function test_todos_son_una_carta_simple_con_firma_y_trato_de_usted(): void
    {
        $avisos = ['registro_aviso', 'solicitud', 'pago_aviso', 'solicitud_web', 'obligacion_equipo', 'obligacion_alerta', 'encuesta', 'contacto', 'cupo', 'boletin'];
        $membresia = ['registro', 'registro_equipo_crea', 'cliente', 'fin_prueba', 'recordatorio_prueba', 'recordatorio_pago', 'pago'];
        foreach ($this->correos() as $nombre => $correo) {
            $html = $correo->render();
            $texto = preg_replace('/\s+/u', ' ', strip_tags(preg_replace('/<(style|title)\b.*?<\/\1>|<!--.*?-->/s', '', $html)));

            // Nada que lo haga ver como publicidad: ni fondos de color (salvo el botón), ni logotipo de encabezado, ni pie de página
            $sinBotones = preg_replace('/<table[^>]*class="boton".*?<\/table>/s', '', $html);
            $this->assertDoesNotMatchRegularExpression('/bgcolor|background/i', $sinBotones, "$nombre: fondo de color");
            $this->assertDoesNotMatchRegularExpression('/Si el botón no abre|MHORIZON ECUADOR S\.A\./u', $texto, "$nombre: pie de página");

            // Firma: Milton y la membresía, solo con su banner; los demás, con texto y sin imágenes
            $this->assertStringContainsString('Saludos cordiales,', $texto, "$nombre: firma");
            $despedida = trim(explode('Saludos cordiales,', $texto)[1]);
            $banner = in_array($nombre, ['respuesta', 'info', 'aclaracion'], true) ? 'Milton Montecé, Partner Manager'
                : (in_array($nombre, $membresia, true) ? 'MHORIZON, Membresía Tributaria, consulta tributaria y contable' : null);
            if ($banner) {
                $this->assertSame('', $despedida, "$nombre: solo el banner");
                $this->assertSame(1, substr_count($html, '<img'), "$nombre: una sola imagen");
                $this->assertStringContainsString('alt="' . $banner . '"', $html, "$nombre: banner");
            } else {
                $this->assertStringNotContainsString('<img', $html, "$nombre: sin imágenes");
                $this->assertStringStartsWith('MHORIZON ' . (in_array($nombre, $avisos, true) ? 'Aviso automático' : 'Consulta tributaria'), $despedida, "$nombre: firma");
            }
            $this->assertMatchesRegularExpression('/Estimad[oa]/u', $texto, "$nombre: saludo");
            $this->assertDoesNotMatchRegularExpression('/\b(tu|tus|tienes|has solicitado|hola|ingresa|solicitaste)\b/iu', $texto, "$nombre: trato de usted");
            $this->assertDoesNotMatchRegularExpression('/tudominio|Laravel|Mhorizon|\bCT-/u', $texto, "$nombre: restos de plantilla");

            // Ninguna acción se ve como texto subrayado: todas son botones redondeados, también en Outlook clásico,
            // que los dibuja con VML (roundrect)
            $this->assertStringNotContainsString('underline', $html, "$nombre: texto subrayado");
            preg_match_all('/<table[^>]*class="boton".*?<\/table>/s', $html, $botones);
            preg_match_all('/<!--\[if mso\]>\s*<table.*?<v:roundrect[^>]*href="([^"]+)"[^>]*arcsize="19%"[^>]*fillcolor="#(?:d4681c|171e27)".*?<!\[endif\]-->/s', $html, $outlook);
            $this->assertCount(count($botones[0]), $outlook[1], "$nombre: botón de Outlook clásico");
            foreach ($botones[0] as $i => $boton) {
                $this->assertStringContainsString('href="' . $outlook[1][$i] . '"', $boton, "$nombre: mismo enlace en los dos");
                $this->assertMatchesRegularExpression('/<td[^>]*bgcolor="#(d4681c|171e27)"[^>]*border-radius: 8px/', $boton, "$nombre: botón");
                $this->assertMatchesRegularExpression('/href="https:\/\/(mhorizon\.com\.ec|wa\.me)\//', $boton, "$nombre: enlace del botón");
            }
        }
    }

    public function test_solo_los_tres_correos_de_consultas_salen_de_milton(): void
    {
        foreach ($this->correos() as $nombre => $correo) {
            $correo->render();
            $deMilton = in_array($nombre, ['respuesta', 'info', 'aclaracion'], true);
            $this->assertSame($deMilton, $correo->hasFrom(self::MILTON, 'Milton Montecé'), $nombre);
            if (!$deMilton) {
                $this->assertSame('MHORIZON', $correo->from[0]['name'], $nombre);
            }
        }
    }

    public function test_texto_de_la_respuesta(): void
    {
        $correo = new RespuestaConsultaMail($this->consulta(), 'pdf');
        $correo->assertHasSubject('Respuesta a su consulta tributaria N.º CTC-18');
        $correo->assertSeeInOrderInText([
            'Estimado(a) Yofel Mera:',
            'En atención a su consulta tributaria del 21 de diciembre de 2026 (N.º CTC-18), adjuntamos el informe',
            'Como parte de los beneficios de su membresía MHORIZON, podrá solicitar aclaraciones',
            'Milton Montecé', 'Partner Manager',
        ]);
        // Los teléfonos y la web de MHORIZON no van en los correos de Milton
        $correo->assertDontSeeInText('098 364 3310')->assertDontSeeInText('www.mhorizon.com.ec');

        // Sin membresía (consultas internas o de antes) no se le habla de beneficios
        (new RespuestaConsultaMail($this->consulta(['membresia_id' => null]), 'pdf'))->assertDontSeeInText('beneficios de su membresía');
    }

    public function test_aclaracion_no_repite_el_saludo(): void
    {
        $html = $this->aclaracion("Estimado(a) Yofel Mera:\n\nSí, aplica también al IVA.")->render();
        $this->assertSame(1, substr_count($html, 'Estimado(a)'));
        $this->assertStringContainsString('Sí, aplica también al IVA.', $html);
    }

    public function test_si_la_cuenta_de_milton_falla_el_cliente_igual_recibe_su_respuesta(): void
    {
        Mail::extend('rota', fn () => new class extends AbstractTransport {
            protected function doSend(SentMessage $message): void
            {
                throw new TransportException('535 credenciales incorrectas');
            }

            public function __toString(): string
            {
                return 'rota';
            }
        });
        config(['mail.mailers.milton' => ['transport' => 'rota', 'password' => 'x']]);

        CorreoMilton::enviar('yofel@empresa.ec', new RespuestaConsultaMail($this->consulta(), 'pdf'));

        $enviados = Mail::mailer('array')->getSymfonyTransport()->messages();
        $this->assertCount(1, $enviados);
        $de = $enviados[0]->getOriginalMessage()->getFrom();
        $this->assertCount(1, $de);
        $this->assertSame(['principal@mhorizon.com.ec', 'Milton Montecé'], [$de[0]->getAddress(), $de[0]->getName()]);
    }

    public function test_el_banner_va_dentro_del_correo_y_sale_de_la_direccion_de_milton(): void
    {
        CorreoMilton::enviar('yofel@empresa.ec', new RespuestaConsultaMail($this->consulta(), 'pdf'));

        $correo = Mail::mailer('array')->getSymfonyTransport()->messages()[0]->getOriginalMessage();
        $this->assertSame(self::MILTON, $correo->getFrom()[0]->getAddress());
        $this->assertStringContainsString('src="cid:', $correo->getHtmlBody());
        $this->assertStringContainsString('SOLICITAR UNA ACLARACIÓN', $correo->getHtmlBody());
        $this->assertStringContainsString('Partner Manager', $correo->getTextBody());
    }

    public function test_avisos_de_membresia_a_milton_con_copia_al_equipo(): void
    {
        Mail::fake();
        CorreoMilton::avisarMembresia(new MembresiaSolicitudMail($this->membresia(), 'renovacion', 'el Portal Cliente'));

        foreach ([self::MILTON, 'consultores@mhorizon.com.ec'] as $para) {
            Mail::assertSent(MembresiaSolicitudMail::class, fn ($m) => $m->hasTo($para) && count($m->to) === 1);
        }
    }
}
