<?php

namespace Tests\Feature;

use App\Mail\AlertaObligacionMail;
use App\Mail\AlertaScoreCliente;
use App\Mail\ContactFormMail;
use App\Mail\MembresiaActivadaMail;
use App\Mail\MembresiaClienteMail;
use App\Mail\MembresiaContratarMail;
use App\Mail\MembresiaFinPruebaMail;
use App\Mail\MembresiaRecordatorioPagoMail;
use App\Mail\MembresiaRegistroMail;
use App\Mail\MembresiaSolicitudMail;
use App\Mail\NotificacionContacto;
use App\Mail\NotificacionMembresia;
use App\Mail\NuevoCorreoInformativoMail;
use App\Mail\ObligacionSubidaMail;
use App\Mail\PagoMembresiaMail;
use App\Mail\AclaracionRecibidaMail;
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
use App\Models\SolicitudMembresia;
use App\Models\Usuario;
use App\Services\CorreoMilton;
use App\Services\PrecioMembresia;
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
            'id' => 18, 'token' => str_repeat('a', 48), 'tipo' => 'tributaria', 'consulta' => '¿Puedo usar el IVA de una compra pagada por transferencia?', 'membresia_id' => 5, 'estado' => 'enviada', 'created_at' => '2026-12-21 10:00:00',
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

    private function contratar(int $meses): SolicitudMembresia
    {
        return (new SolicitudMembresia)->forceFill([
            'id' => 7, 'ruc' => '0992345678001', 'empresa' => 'Andina S.A.', 'ciudad' => 'Guayaquil', 'nombre' => 'María López', 'perfil' => 'Contador',
            'correo' => 'maria@andina.ec', 'telefono' => '0991234567', 'meses' => $meses, 'precio' => PrecioMembresia::calcular($meses),
        ]);
    }

    private function aclaracion(string $respuesta, array $anteriores = []): RespuestaAclaracionMail
    {
        $a = (new ConsultaAclaracion)->forceFill(['id' => 1, 'consulta_id' => 18, 'pregunta' => '¿Aplica también al IVA?', 'respuesta' => $respuesta]);

        return new RespuestaAclaracionMail($a->setRelation('consulta', $this->consulta(['respondida_at' => '2026-12-22 09:30:00'])->setRelation('aclaraciones', collect($anteriores))));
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
            'info' => new SolicitudInformacionMail($this->consulta(), "Estimado(a) Yofel Mera:\n\nIndique:\n\n- El monto\n- La fecha"),
            'aclaracion' => $this->aclaracion('Sí, aplica también al IVA.'),
            'aclaracion_equipo' => new AclaracionRecibidaMail($this->aclaracion('')->aclaracion),
            'registro' => new MembresiaRegistroMail($this->membresia(), true, 'creada'),
            'registro_equipo_crea' => new MembresiaRegistroMail($this->membresia(['origen' => 'manual']), true, 'creada_por_equipo'),
            'registro_aviso' => new MembresiaRegistroMail($this->membresia(), false, 'creada'),
            'cliente' => new MembresiaClienteMail($this->membresia()),
            'activada' => new MembresiaActivadaMail($this->membresia(['origen' => 'pago']), false),
            'renovada' => new MembresiaActivadaMail($this->membresia(['origen' => 'pago']), true),
            'fin_prueba' => new MembresiaFinPruebaMail($this->membresia(['periodo_vence_at' => now()->subDay()])),
            'recordatorio_prueba' => new MembresiaRecordatorioPagoMail($this->membresia()),
            'recordatorio_pago' => new MembresiaRecordatorioPagoMail($this->membresia(['origen' => 'manual', 'gracia_hasta_at' => now()->addDays(15)])),
            'solicitud' => new MembresiaSolicitudMail($this->membresia(), 'renovacion', 'el Portal Cliente'),
            'solicitud_varios_meses' => new MembresiaSolicitudMail($this->membresia(['solicitud_meses' => 6]), 'activacion', 'el Portal Cliente'),
            'contratar_equipo' => new MembresiaContratarMail($this->contratar(12), false),
            'contratar_cliente' => new MembresiaContratarMail($this->contratar(12), true),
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
        foreach ($this->correos() as $nombre => $correo) {
            $html = $correo->render();
            $texto = preg_replace('/\s+/u', ' ', strip_tags(preg_replace('/<(style|title)\b.*?<\/\1>|<!--.*?-->/s', '', $html)));

            // Nada que lo haga ver como publicidad: ni fondos de color (salvo el botón), ni logotipo de encabezado, ni pie de página
            $sinBotones = preg_replace('/<table[^>]*class="boton".*?<\/table>/s', '', $html);
            $this->assertDoesNotMatchRegularExpression('/bgcolor|background/i', $sinBotones, "$nombre: fondo de color");
            $this->assertDoesNotMatchRegularExpression('/Si el botón no abre|MHORIZON ECUADOR S\.A\./u', $texto, "$nombre: pie de página");

            // Firma: solo el banner, el de Milton en sus tres correos y el del equipo en los demás
            // (en la aclaración, después del banner van citados los mensajes anteriores del mismo correo)
            $despues = trim(explode('Saludos cordiales,', $texto)[1] ?? 'sin firma');
            $nombre === 'aclaracion'
                ? $this->assertStringStartsWith('El 22 de diciembre de 2026, 09:30, Milton Montecé escribió: Estimado(a) Yofel Mera:', $despues)
                : $this->assertSame('', $despues, "$nombre: solo el banner");
            $banner = in_array($nombre, ['respuesta', 'info', 'aclaracion'], true) ? 'Milton Montecé, Partner Manager'
                : 'Equipo MHORIZON, consultoría empresarial';
            $this->assertSame(1, substr_count($html, '<img'), "$nombre: una sola imagen");
            $this->assertStringContainsString('alt="' . $banner . '"', $html, "$nombre: banner");
            $this->assertMatchesRegularExpression('/Estimad[oa]/u', $texto, "$nombre: saludo");
            $this->assertDoesNotMatchRegularExpression('/\b(tu|tus|tienes|has solicitado|hola|ingresa|solicitaste)\b/iu', $texto, "$nombre: trato de usted");
            $this->assertDoesNotMatchRegularExpression('/Reciba un cordial saludo/iu', $texto, "$nombre: saludo repetido");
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

    public function test_aclaracion_cita_de_que_trata_la_consulta(): void
    {
        $this->aclaracion('Sí.')->assertSeeInOrderInText([
            'N.º CTC-18, relacionada con “¿Puedo usar el IVA de una compra pagada por transferencia?”, le compartimos nuestra respuesta:',
            '¿Aplica también al IVA?', 'Sí.', 'Si necesita otra aclaración',
        ]);

        // El tema que resume el sistema va primero; si no hay, el comienzo de la consulta, sin el perfil de la empresa ni palabras cortadas
        $this->assertSame('Crédito tributario del IVA', $this->consulta(['asunto' => 'Crédito tributario del IVA.'])->extracto());
        $this->assertSame('Quiero deducir un gasto', $this->consulta(['consulta' => "Quiero deducir\nun gasto.\n\nPerfil de la empresa:\nRégimen general"])->extracto());
        $largo = $this->consulta(['consulta' => str_repeat('retenciones ', 40)])->extracto();
        $this->assertLessThanOrEqual(121, mb_strlen($largo));
        $this->assertStringEndsWith('retenciones…', $largo);
    }

    public function test_bienvenida_a_la_membresia_segun_la_cuenta(): void
    {
        $prueba = fn (string $cuenta, array $m = []) => new MembresiaRegistroMail($this->membresia($m), true, $cuenta);

        $prueba('creada')->assertSeeInOrderInHtml(['Su usuario y su contraseña ya están creados.', 'La membresía gratuita le ofrece', 'Aclaraciones:', 'HACER MI CONSULTA', 'solicite su activación a través de su portal']);
        $prueba('creada_por_equipo', ['origen' => 'manual'])->assertSeeInOrderInHtml(['solo falta que cree su contraseña', 'Su membresía le ofrece', 'CREAR MI CONTRASEÑA', 'solicitar la renovación']);
        // Quien ya tenía usuario no recibe "ya están creados"
        foreach (['existente', 'cliente'] as $cuenta) {
            $prueba($cuenta)->assertSeeInHtml('con su usuario y su contraseña de siempre')->assertDontSeeInHtml('ya están creados');
        }
    }

    public function test_portal_completo_es_un_aviso_y_no_una_bienvenida(): void
    {
        $correo = new MembresiaClienteMail($this->membresia());
        $correo->assertHasSubject('Nuevas funciones disponibles en su Portal Cliente');
        $correo->assertDontSeeInHtml('bienvenida')->assertSeeInOrderInHtml(['dispone de nuevas funciones', 'Panel de Control', 'Biblioteca']);
    }

    public function test_la_oferta_de_lanzamiento_solo_va_al_terminar_la_prueba(): void
    {
        (new MembresiaRecordatorioPagoMail($this->membresia()))->assertSeeInHtml('oferta por lanzamiento');
        (new MembresiaRecordatorioPagoMail($this->membresia(['origen' => 'pago'])))->assertDontSeeInHtml('oferta por lanzamiento')->assertSeeInHtml('Un asesor le enviará la factura.');
    }

    public function test_las_aclaraciones_llegan_en_el_mismo_correo_de_la_respuesta(): void
    {
        $anterior = (new ConsultaAclaracion)->forceFill([
            'id' => 7, 'consulta_id' => 18, 'pregunta' => '¿Y si pagué en efectivo?', 'respuesta' => "Estimado Yofel:\n\nEn efectivo no aplica.", 'estado' => 'enviada', 'respondida_at' => '2026-12-23 11:00:00',
        ])->setRelation('consulta', $this->consulta());
        $borrador = (new ConsultaAclaracion)->forceFill(['id' => 8, 'consulta_id' => 18, 'pregunta' => 'Sin responder', 'respuesta' => 'Borrador interno', 'estado' => 'por_revisar']);

        foreach ([new RespuestaConsultaMail($this->consulta(), 'pdf'), $this->aclaracion('Sí, aplica.'), $this->aclaracion('Sí, aplica.', [$anterior, $borrador])] as $correo) {
            CorreoMilton::enviar('yofel@empresa.ec', $correo);
        }
        [$respuesta, $primera, $segunda] = Mail::mailer('array')->getSymfonyTransport()->messages()->map(fn ($m) => $m->getOriginalMessage())->all();
        $valor = fn ($correo, $campo) => $correo->getHeaders()->get($campo)?->getBodyAsString();
        $id = $valor($respuesta, 'Message-ID');

        // Mismo asunto con "Re:", mismo remitente y mismo destinatario, como respuesta al correo de la consulta
        $this->assertMatchesRegularExpression('/^<ctc-18\.[0-9a-f]{20}@mhorizon\.com\.ec>$/', $id);
        $this->assertStringNotContainsString(str_repeat('a', 10), $id);
        $this->assertSame('Respuesta a su consulta tributaria N.º CTC-18', $respuesta->getSubject());
        foreach ([$primera, $segunda] as $m) {
            $this->assertSame('Re: ' . $respuesta->getSubject(), $m->getSubject());
            $this->assertEquals($respuesta->getFrom(), $m->getFrom());
            $this->assertEquals($respuesta->getTo(), $m->getTo());
        }
        $this->assertSame([$id, $id], [$valor($primera, 'In-Reply-To'), $valor($primera, 'References')]);

        // La siguiente aclaración continúa la última que recibió el cliente; lo que sigue en revisión no se cita
        $this->assertSame('<' . $anterior->idCorreo() . '>', $valor($segunda, 'In-Reply-To'));
        $this->assertSame($id . ' <' . $anterior->idCorreo() . '>', $valor($segunda, 'References'));
        $texto = preg_replace('/\s+/u', ' ', $segunda->getTextBody());
        $this->assertStringContainsString('El 23 de diciembre de 2026, 11:00, Milton Montecé escribió: Su pregunta: ¿Y si pagué en efectivo? En efectivo no aplica. El 22 de diciembre de 2026, 09:30, Milton Montecé escribió:', $texto);
        $this->assertStringNotContainsString('Borrador interno', $segunda->getHtmlBody() . $texto);
    }

    public function test_aclaracion_no_repite_el_saludo(): void
    {
        $html = $this->aclaracion("Estimado(a) Yofel Mera:\n\nSí, aplica también al IVA.")->render();
        $this->assertSame(1, substr_count(explode('escribió:', $html)[0], 'Estimado(a)')); // antes de los mensajes citados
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

    public function test_compra_directa_muestra_el_plazo_y_el_total_en_los_dos_correos(): void
    {
        foreach ([true, false] as $paraCliente) {
            $correo = new MembresiaContratarMail($this->contratar(12), $paraCliente);
            $texto = preg_replace('/\s+/u', ' ', strip_tags($correo->render()));
            $this->assertStringContainsString('Plazo: 1 año', $texto);
            $this->assertStringContainsString('Valor: USD 1.320,00 (12 × USD 110,00)', $texto);
            $this->assertStringContainsString('Descuento: −USD 132,00 (10 %)', $texto);
            $this->assertStringContainsString('IVA 15 %: USD 178,20', $texto);
            $this->assertStringContainsString('Total a pagar: USD 1.366,20', $texto);
        }

        // El equipo entra directo a la solicitud; al cliente se le explica que todavía falta la activación
        $this->assertStringContainsString('https://mhorizon.com.ec/intranet?solicitud=7', (new MembresiaContratarMail($this->contratar(1), false))->render());
        $this->assertStringContainsString('crearemos su usuario', (new MembresiaContratarMail($this->contratar(1), true))->render());
    }
}
